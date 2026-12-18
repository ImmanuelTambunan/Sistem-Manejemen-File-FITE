package service

import (
	"bufio"
	"bytes"
	"context"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"net/mail"
	"runtime"
	"sort"
	"strings"
	"sync"

	"fite-arsip-api/internal/apperr"
	"fite-arsip-api/internal/domain"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// ImportColumns: urutan kolom template CSV impor pengguna.
var ImportColumns = []string{"nim_nip", "name", "email", "role_key", "prodi_code"}

// MaxImportRows membatasi jumlah baris data per berkas agar permintaan tetap singkat.
const MaxImportRows = 1000

// ImportBcryptCost sengaja sama dengan pembuatan akun manual.
var ImportBcryptCost = 12

// DefaultPassword menghasilkan kata sandi template untuk akun hasil impor.
func DefaultPassword(nimNip string) string {
	return "Del@" + nimNip
}

type ImportSkipped struct {
	Row    int    `json:"row"`
	NIMNIP string `json:"nim_nip"`
	Email  string `json:"email"`
	Reason string `json:"reason"`
}

type ImportResult struct {
	TotalRows int             `json:"total_rows"`
	Imported  int             `json:"imported"`
	Failed    int             `json:"failed"`
	Skipped   []ImportSkipped `json:"skipped"`
}

type importRow struct {
	line   int
	nimNip string
	name   string
	email  string
	role   domain.Role
	prodi  *domain.Prodi
	hash   string
}

// ImportUsersCSV membaca CSV (pemisah koma atau titik koma, header wajib) lalu membuat
// akun baru dengan kata sandi template Del@<nim_nip> dan must_change_password = true.
// Baris yang tidak valid atau duplikat dilewati dan dilaporkan; baris lain tetap diproses.
func ImportUsersCSV(ctx context.Context, db *gorm.DB, r io.Reader) (*ImportResult, error) {
	records, err := readImportCSV(r)
	if err != nil {
		return nil, err
	}

	var roles []domain.Role
	if err := db.WithContext(ctx).Find(&roles).Error; err != nil {
		return nil, err
	}
	roleByKey := map[string]domain.Role{}
	for _, ro := range roles {
		roleByKey[ro.Key] = ro
	}
	var prodis []domain.Prodi
	if err := db.WithContext(ctx).Find(&prodis).Error; err != nil {
		return nil, err
	}
	prodiByCode := map[string]*domain.Prodi{}
	for i := range prodis {
		prodiByCode[strings.ToUpper(prodis[i].Code)] = &prodis[i]
	}

	res := &ImportResult{TotalRows: len(records), Skipped: []ImportSkipped{}}
	skip := func(line int, nimNip, email, reason string) {
		res.Skipped = append(res.Skipped, ImportSkipped{Row: line, NIMNIP: nimNip, Email: email, Reason: reason})
	}

	seenEmail := map[string]int{}
	seenID := map[string]int{}
	rows := make([]*importRow, 0, len(records))
	for _, rr := range records {
		line, rec := rr.line, rr.fields
		nimNip := strings.TrimSpace(rec[0])
		name := strings.TrimSpace(rec[1])
		email := strings.ToLower(strings.TrimSpace(rec[2]))
		roleKey := strings.ToLower(strings.TrimSpace(rec[3]))
		prodiCode := strings.ToUpper(strings.TrimSpace(rec[4]))

		switch {
		case nimNip == "" || name == "" || email == "" || roleKey == "":
			skip(line, nimNip, email, "Kolom nim_nip, name, email, dan role_key wajib diisi.")
			continue
		case len(nimNip) > 30:
			skip(line, nimNip, email, "nim_nip maksimal 30 karakter.")
			continue
		case len(name) > 100:
			skip(line, nimNip, email, "Nama maksimal 100 karakter.")
			continue
		}
		if a, err := mail.ParseAddress(email); err != nil || a.Address != email || len(email) > 255 {
			skip(line, nimNip, email, "Format email tidak valid.")
			continue
		}
		role, ok := roleByKey[roleKey]
		if !ok {
			skip(line, nimNip, email, fmt.Sprintf("role_key %q tidak dikenal.", roleKey))
			continue
		}
		if roleKey == domain.RoleSuperAdmin {
			skip(line, nimNip, email, "Akun super_admin tidak dapat dibuat lewat impor CSV.")
			continue
		}
		var prodi *domain.Prodi
		if prodiCode != "" {
			p, ok := prodiByCode[prodiCode]
			if !ok {
				skip(line, nimNip, email, fmt.Sprintf("prodi_code %q tidak ditemukan.", prodiCode))
				continue
			}
			if !p.IsActive {
				skip(line, nimNip, email, fmt.Sprintf("Program studi %s tidak aktif.", p.Code))
				continue
			}
			prodi = p
		}
		switch roleKey {
		case domain.RoleMahasiswa, domain.RoleDosen, domain.RoleKaprodi:
			if prodi == nil {
				skip(line, nimNip, email, "prodi_code wajib diisi untuk peran "+roleKey+".")
				continue
			}
		default:
			prodi = nil // peran fakultas tidak terikat prodi
		}
		if prev, dup := seenEmail[email]; dup {
			skip(line, nimNip, email, fmt.Sprintf("Email duplikat dengan baris %d.", prev))
			continue
		}
		if prev, dup := seenID[nimNip]; dup {
			skip(line, nimNip, email, fmt.Sprintf("NIM/NIP duplikat dengan baris %d.", prev))
			continue
		}
		seenEmail[email] = line
		seenID[nimNip] = line
		rows = append(rows, &importRow{line: line, nimNip: nimNip, name: name, email: email, role: role, prodi: prodi})
	}

	// Cek duplikat terhadap data yang sudah ada (termasuk akun yang di-soft-delete,
	// karena indeks unik di MySQL tetap berlaku untuk baris tersebut).
	if len(rows) > 0 {
		emails := make([]string, 0, len(rows))
		ids := make([]string, 0, len(rows))
		for _, r := range rows {
			emails = append(emails, r.email)
			ids = append(ids, r.nimNip)
		}
		var existing []domain.User
		if err := db.WithContext(ctx).Unscoped().Select("email", "nim", "nip").
			Where("email IN ? OR nim IN ? OR nip IN ?", emails, ids, ids).Find(&existing).Error; err != nil {
			return nil, err
		}
		takenEmail := map[string]bool{}
		takenID := map[string]bool{}
		for _, u := range existing {
			takenEmail[strings.ToLower(u.Email)] = true
			if u.NIM != nil {
				takenID[*u.NIM] = true
			}
			if u.NIP != nil {
				takenID[*u.NIP] = true
			}
		}
		kept := rows[:0]
		for _, r := range rows {
			switch {
			case takenEmail[r.email]:
				skip(r.line, r.nimNip, r.email, "Email sudah terdaftar.")
			case takenID[r.nimNip]:
				skip(r.line, r.nimNip, r.email, "NIM/NIP sudah terdaftar.")
			default:
				kept = append(kept, r)
			}
		}
		rows = kept
	}

	if err := hashImportPasswords(ctx, rows); err != nil {
		return nil, err
	}

	for _, r := range rows {
		u := domain.User{
			Name:               r.name,
			Email:              r.email,
			PasswordHash:       r.hash,
			RoleID:             r.role.ID,
			IsActive:           true,
			MustChangePassword: true,
		}
		id := r.nimNip
		if r.role.Key == domain.RoleMahasiswa {
			u.NIM = &id
		} else {
			u.NIP = &id
		}
		if r.prodi != nil {
			u.ProdiID = &r.prodi.ID
		}
		if err := db.WithContext(ctx).Omit("Role", "Prodi").Create(&u).Error; err != nil {
			skip(r.line, r.nimNip, r.email, "Gagal menyimpan: data bentrok dengan akun lain.")
			continue
		}
		res.Imported++
	}

	res.Failed = len(res.Skipped)
	sortSkipped(res.Skipped)
	return res, nil
}

func hashImportPasswords(ctx context.Context, rows []*importRow) error {
	if len(rows) == 0 {
		return nil
	}
	workers := runtime.NumCPU()
	if workers > len(rows) {
		workers = len(rows)
	}
	jobs := make(chan *importRow)
	var wg sync.WaitGroup
	var once sync.Once
	var firstErr error
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for r := range jobs {
				h, err := bcrypt.GenerateFromPassword([]byte(DefaultPassword(r.nimNip)), ImportBcryptCost)
				if err != nil {
					once.Do(func() { firstErr = err })
					continue
				}
				r.hash = string(h)
			}
		}()
	}
	for _, r := range rows {
		if ctx.Err() != nil {
			break
		}
		jobs <- r
	}
	close(jobs)
	wg.Wait()
	if err := ctx.Err(); err != nil {
		return err
	}
	return firstErr
}

func sortSkipped(s []ImportSkipped) {
	sort.SliceStable(s, func(i, j int) bool { return s[i].Row < s[j].Row })
}

// readImportCSV memvalidasi header dan mengembalikan baris data (tanpa header).
type csvRecord struct {
	line   int
	fields []string
}

func readImportCSV(r io.Reader) ([]csvRecord, error) {
	br := bufio.NewReader(r)
	if b, _ := br.Peek(3); bytes.Equal(b, []byte{0xEF, 0xBB, 0xBF}) {
		_, _ = br.Discard(3) // BOM dari Excel
	}
	firstLine, err := br.Peek(4096)
	if err != nil && !errors.Is(err, io.EOF) && !errors.Is(err, bufio.ErrBufferFull) {
		return nil, err
	}
	if i := bytes.IndexByte(firstLine, '\n'); i >= 0 {
		firstLine = firstLine[:i]
	}
	cr := csv.NewReader(br)
	cr.TrimLeadingSpace = true
	cr.FieldsPerRecord = -1
	if bytes.Count(firstLine, []byte(";")) > bytes.Count(firstLine, []byte(",")) {
		cr.Comma = ';' // Excel berlokal Indonesia menyimpan CSV dengan titik koma
	}

	header, err := cr.Read()
	if errors.Is(err, io.EOF) {
		return nil, apperr.FieldError("file", "Berkas CSV kosong.")
	}
	if err != nil {
		return nil, apperr.FieldError("file", "Berkas CSV tidak dapat dibaca: "+err.Error())
	}
	index := map[string]int{}
	for i, h := range header {
		index[strings.ToLower(strings.TrimSpace(h))] = i
	}
	missing := []string{}
	for _, col := range ImportColumns {
		if _, ok := index[col]; !ok {
			missing = append(missing, col)
		}
	}
	if len(missing) > 0 {
		return nil, apperr.FieldError("file", "Header CSV wajib memuat kolom: "+strings.Join(ImportColumns, ", ")+
			". Kolom yang hilang: "+strings.Join(missing, ", ")+".")
	}

	out := []csvRecord{}
	for {
		rec, err := cr.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, apperr.FieldError("file", "Format CSV tidak valid: "+err.Error())
		}
		blank := true
		for _, f := range rec {
			if strings.TrimSpace(f) != "" {
				blank = false
				break
			}
		}
		if blank {
			continue
		}
		row := make([]string, len(ImportColumns))
		for i, col := range ImportColumns {
			if j := index[col]; j < len(rec) {
				row[i] = rec[j]
			}
		}
		line, _ := cr.FieldPos(0)
		out = append(out, csvRecord{line: line, fields: row})
		if len(out) > MaxImportRows {
			return nil, apperr.FieldError("file", fmt.Sprintf("Maksimal %d baris data per impor.", MaxImportRows))
		}
	}
	if len(out) == 0 {
		return nil, apperr.FieldError("file", "Berkas CSV tidak memiliki baris data.")
	}
	return out, nil
}

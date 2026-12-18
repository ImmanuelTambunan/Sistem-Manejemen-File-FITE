package service_test

import (
	"context"
	"strings"
	"testing"

	"fite-arsip-api/internal/domain"
	"fite-arsip-api/internal/service"

	"gorm.io/gorm"
)

func seedImportRefs(t *testing.T, db *gorm.DB) {
	t.Helper()
	for _, k := range domain.AllRoles {
		db.Create(&domain.Role{Key: k, Name: k})
	}
	db.Create(&domain.Prodi{Code: "IF", Name: "Informatika", IsActive: true})
	db.Create(&domain.Prodi{Code: "SI", Name: "Sistem Informasi", IsActive: true})
	db.Create(&domain.Prodi{Code: "TE", Name: "Teknik Elektro", IsActive: false})
}

func TestImportUsersCSV(t *testing.T) {
	service.ImportBcryptCost = 4 // percepat test; produksi tetap 12
	defer func() { service.ImportBcryptCost = 12 }()

	db := setupTestDB(t)
	seedImportRefs(t, db)
	ctx := context.Background()
	existing := seedUser(t, db, domain.RoleDosen, "sudah.ada@del.ac.id", "Secret123", true, false)
	nip := "NIP-LAMA"
	existing.NIP = &nip
	db.Save(existing)

	csv := "\uFEFFnim_nip,name,email,role_key,prodi_code\n" +
		"11S22001,Ani Mahasiswa,ani@del.ac.id,mahasiswa,IF\n" + // 2 ok
		"1987001,Budi Dosen,BUDI@del.ac.id,dosen,si\n" + // 3 ok (case-insensitive)
		"11S22002,Duplikat Email,ani@del.ac.id,mahasiswa,IF\n" + // 4 dup email dalam file
		"NIP-LAMA,Dup NIP,baru@del.ac.id,dosen,IF\n" + // 5 dup NIP di DB
		"9999,Dup Email DB,sudah.ada@del.ac.id,baak,\n" + // 6 dup email di DB
		"11S22003,Tanpa Prodi,tp@del.ac.id,mahasiswa,\n" + // 7 prodi wajib
		"11S22004,Role Salah,rs@del.ac.id,rektor,IF\n" + // 8 role tidak dikenal
		"11S22005,Email Salah,bukan-email,mahasiswa,IF\n" + // 9 email tidak valid
		"\n" + // baris kosong diabaikan
		"12345,Pak Dekan,dekan.baru@del.ac.id,dekan,IF\n" + // 11 ok (prodi diabaikan)
		"7777,Admin Baru,sa@del.ac.id,super_admin,\n" + // 12 super_admin ditolak
		"11S22006,Prodi Nonaktif,pn@del.ac.id,mahasiswa,TE\n" // 13 prodi tidak aktif

	res, err := service.ImportUsersCSV(ctx, db, strings.NewReader(csv))
	if err != nil {
		t.Fatalf("import failed: %v", err)
	}
	if res.TotalRows != 11 || res.Imported != 3 || res.Failed != 8 || len(res.Skipped) != 8 {
		t.Fatalf("unexpected summary: %+v", res)
	}
	wantRows := []int{4, 5, 6, 7, 8, 9, 12, 13}
	got := map[int]bool{}
	for _, s := range res.Skipped {
		got[s.Row] = true
		if s.Reason == "" {
			t.Errorf("row %d skipped without reason", s.Row)
		}
	}
	for _, r := range wantRows {
		if !got[r] {
			t.Errorf("expected row %d to be skipped, got %+v", r, res.Skipped)
		}
	}

	var ani domain.User
	if err := db.Preload("Role").Where("email = ?", "ani@del.ac.id").First(&ani).Error; err != nil {
		t.Fatalf("imported user missing: %v", err)
	}
	if !ani.MustChangePassword || ani.NIM == nil || *ani.NIM != "11S22001" || ani.ProdiID == nil || ani.Role.Key != "mahasiswa" {
		t.Errorf("imported mahasiswa has wrong fields: %+v", ani)
	}
	var budi domain.User
	db.Where("email = ?", "budi@del.ac.id").First(&budi)
	if budi.NIP == nil || *budi.NIP != "1987001" || budi.NIM != nil {
		t.Errorf("dosen should store nim_nip as NIP")
	}
	var dekan domain.User
	db.Where("email = ?", "dekan.baru@del.ac.id").First(&dekan)
	if dekan.ProdiID != nil {
		t.Errorf("dekan must not be bound to a prodi")
	}

	// Kata sandi template Del@<nim_nip> dapat dipakai login dan menuntut ganti sandi
	auth := service.NewAuthService(db, testConfig())
	pair, err := auth.Login(ctx, "ani@del.ac.id", "Del@11S22001", "ua", "127.0.0.1")
	if err != nil {
		t.Fatalf("login with template password failed: %v", err)
	}
	if !pair.User.MustChangePassword {
		t.Errorf("expected must_change_password=true after import")
	}
}

func TestImportUsersCSV_HeaderAndSemicolon(t *testing.T) {
	service.ImportBcryptCost = 4
	defer func() { service.ImportBcryptCost = 12 }()
	db := setupTestDB(t)
	seedImportRefs(t, db)
	ctx := context.Background()

	if _, err := service.ImportUsersCSV(ctx, db, strings.NewReader("nim,nama\n1,a\n")); err == nil {
		t.Errorf("expected error for missing header columns")
	}
	if _, err := service.ImportUsersCSV(ctx, db, strings.NewReader("")); err == nil {
		t.Errorf("expected error for empty file")
	}
	if _, err := service.ImportUsersCSV(ctx, db, strings.NewReader("nim_nip,name,email,role_key,prodi_code\n")); err == nil {
		t.Errorf("expected error for header-only file")
	}

	// Excel berlokal Indonesia memakai titik koma; urutan kolom boleh berbeda
	csv := "email;role_key;name;nim_nip;prodi_code\r\nsemi@del.ac.id;baak;Staf BAAK;3333;\r\n"
	res, err := service.ImportUsersCSV(ctx, db, strings.NewReader(csv))
	if err != nil || res.Imported != 1 {
		t.Fatalf("semicolon import failed: res=%+v err=%v", res, err)
	}
}

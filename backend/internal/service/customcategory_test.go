package service_test

import (
	"context"
	"strings"
	"testing"

	"fite-arsip-api/internal/domain"
	"fite-arsip-api/internal/service"
	"fite-arsip-api/internal/storage"
)

func strp(s string) *string { return &s }

func TestResolveCustomCategory(t *testing.T) {
	other := domain.Category{Name: "Lainnya", AllowsCustom: true}
	regular := domain.Category{Name: "Proposal TA/PA"}

	cases := []struct {
		name    string
		cat     domain.Category
		raw     *string
		want    *string
		wantErr bool
	}{
		{"kategori biasa mengabaikan isian", regular, strp("Sertifikat"), nil, false},
		{"lainnya wajib diisi (nil)", other, nil, nil, true},
		{"lainnya wajib diisi (spasi)", other, strp("   "), nil, true},
		{"spasi dirapikan", other, strp("  Sertifikat   Lomba  "), strp("Sertifikat Lomba"), false},
		{"tepat 100 karakter", other, strp(strings.Repeat("a", 100)), strp(strings.Repeat("a", 100)), false},
		{"lebih dari 100 karakter", other, strp(strings.Repeat("é", 101)), nil, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := service.ResolveCustomCategory(tc.cat, tc.raw)
			if (err != nil) != tc.wantErr {
				t.Fatalf("err = %v, wantErr %v", err, tc.wantErr)
			}
			if (got == nil) != (tc.want == nil) || (got != nil && *got != *tc.want) {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
		})
	}
}

func TestDocumentService_CustomCategory(t *testing.T) {
	db := setupTestDB(t)
	docSvc := service.NewDocumentService(db, storage.NewMemoryStorage())
	ctx := context.Background()

	prodi := domain.Prodi{Code: "IF", Name: "S1 Informatika", IsActive: true}
	db.Create(&prodi)
	mhs := seedUser(t, db, domain.RoleMahasiswa, "mhs.lain@del.ac.id", "Secret123", true, false)
	mhs.ProdiID, mhs.Prodi = &prodi.ID, &prodi
	db.Save(mhs)
	dosen := seedUser(t, db, domain.RoleDosen, "dosen.lain@del.ac.id", "Secret123", true, false)
	dosen.ProdiID, dosen.Prodi = &prodi.ID, &prodi
	db.Save(dosen)

	other := domain.Category{Name: "Lainnya", AllowsCustom: true, AllowedRoles: domain.AllRoles}
	regular := domain.Category{Name: "Proposal TA/PA", AllowedRoles: domain.StringList{domain.RoleMahasiswa}}
	db.Create(&other)
	db.Create(&regular)

	upload := func(name string) *service.UploadInfo {
		up, err := service.InspectUpload(createMultipartFileHeader(t, name, []byte("%PDF-1.4 isi")), 10<<20)
		if err != nil {
			t.Fatalf("inspect: %v", err)
		}
		t.Cleanup(func() { up.File.Close() })
		return up
	}

	// Lainnya tanpa jenis berkas ditolak, untuk semua peran.
	if _, err := docSvc.Create(ctx, service.CreateInput{Actor: dosen, Title: "X", CategoryID: other.ID, CustomCategory: strp(" "), Upload: upload("x.pdf")}); err == nil {
		t.Fatal("expected error when custom category empty")
	}

	doc, err := docSvc.Create(ctx, service.CreateInput{Actor: mhs, Title: "Piagam", CategoryID: other.ID, CustomCategory: strp(" Sertifikat  Lomba "), Public: false, Upload: upload("piagam.pdf")})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if doc.CustomCategory == nil || *doc.CustomCategory != "Sertifikat Lomba" {
		t.Fatalf("custom category not stored: %v", doc.CustomCategory)
	}
	// Mahasiswa di kategori Lainnya tetap wajib publik dan menunggu verifikasi BAAK,
	// walaupun meminta privat.
	if doc.Visibility != "public" || doc.VerificationStatus == nil || *doc.VerificationStatus != "pending" {
		t.Fatalf("mahasiswa upload in Lainnya must be public+pending, got %s %v", doc.Visibility, doc.VerificationStatus)
	}
	var pending int64
	db.Model(&domain.Verification{}).Where("document_id = ? AND status = ?", doc.ID, "pending").Count(&pending)
	if pending != 1 {
		t.Fatalf("expected verification queue entry, got %d", pending)
	}
	if _, err := docSvc.ChangeVisibility(ctx, mhs, doc.ID, "private"); err == nil {
		t.Fatal("mahasiswa must not switch Lainnya document to private")
	}

	// Pencarian menjangkau jenis berkas kustom.
	list, total, err := docSvc.List(ctx, mhs, service.DocumentFilter{Q: "lomba"}, false)
	if err != nil || total != 1 || list[0].ID != doc.ID {
		t.Fatalf("search by custom category failed: total=%d err=%v", total, err)
	}

	// Ubah jenis berkas saja.
	doc, err = docSvc.UpdateMeta(ctx, mhs, doc, service.UpdateMetaInput{CustomCategory: strp("Sertifikat Seminar")})
	if err != nil || *doc.CustomCategory != "Sertifikat Seminar" {
		t.Fatalf("update custom: %v %v", err, doc.CustomCategory)
	}

	// Pindah ke kategori biasa menghapus jenis kustom.
	doc, err = docSvc.UpdateMeta(ctx, mhs, doc, service.UpdateMetaInput{CategoryID: &regular.ID})
	if err != nil || doc.CustomCategory != nil {
		t.Fatalf("switch to regular: %v %v", err, doc.CustomCategory)
	}

	// Kategori biasa tidak menerima jenis kustom.
	if _, err := docSvc.UpdateMeta(ctx, mhs, doc, service.UpdateMetaInput{CustomCategory: strp("Apa saja")}); err == nil {
		t.Fatal("expected error setting custom label on regular category")
	}

	// Kembali ke Lainnya tanpa jenis berkas ditolak.
	if _, err := docSvc.UpdateMeta(ctx, mhs, doc, service.UpdateMetaInput{CategoryID: &other.ID}); err == nil {
		t.Fatal("expected error switching to Lainnya without custom label")
	}
}

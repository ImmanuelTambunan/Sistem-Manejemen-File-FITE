package handler_test

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"fite-arsip-api/internal/domain"
	"fite-arsip-api/internal/service"
)

func csvUpload(t *testing.T, filename, content, token string) *http.Request {
	t.Helper()
	body := new(bytes.Buffer)
	mw := multipart.NewWriter(body)
	fw, _ := mw.CreateFormFile("file", filename)
	_, _ = fw.Write([]byte(content))
	_ = mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/users/import", body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	return req
}

func TestUserImportEndpoint(t *testing.T) {
	service.ImportBcryptCost = 4
	defer func() { service.ImportBcryptCost = 12 }()

	engine, db, _, _ := setupDocHandlerEnv(t)
	prodi := domain.Prodi{Code: "IF", Name: "Informatika", IsActive: true}
	db.Create(&prodi)
	seedUserForDoc(t, db, domain.RoleSuperAdmin, "sa@del.ac.id", "Password123", nil)
	seedUserForDoc(t, db, domain.RoleBaak, "baak@del.ac.id", "Password123", nil)
	seedUserForDoc(t, db, domain.RoleMahasiswa, "lama@del.ac.id", "Password123", &prodi.ID)
	saToken := loginAndGetToken(t, engine, "sa@del.ac.id", "Password123")
	baakToken := loginAndGetToken(t, engine, "baak@del.ac.id", "Password123")

	csv := "nim_nip,name,email,role_key,prodi_code\n" +
		"11S23001,Mahasiswa Baru,baru@del.ac.id,mahasiswa,IF\n" +
		"11S23002,Duplikat,lama@del.ac.id,mahasiswa,IF\n"

	// Non-Super Admin ditolak
	w := httptest.NewRecorder()
	engine.ServeHTTP(w, csvUpload(t, "u.csv", csv, baakToken))
	if w.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for BAAK, got %d", w.Code)
	}

	// Ekstensi selain .csv ditolak
	w = httptest.NewRecorder()
	engine.ServeHTTP(w, csvUpload(t, "u.xlsx", csv, saToken))
	if w.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 for non-csv file, got %d: %s", w.Code, w.Body.String())
	}

	w = httptest.NewRecorder()
	engine.ServeHTTP(w, csvUpload(t, "u.csv", csv, saToken))
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", w.Code, w.Body.String())
	}
	var resp struct {
		Data service.ImportResult `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &resp)
	if resp.Data.Imported != 1 || resp.Data.Failed != 1 || len(resp.Data.Skipped) != 1 || resp.Data.Skipped[0].Row != 3 {
		t.Fatalf("unexpected summary: %+v", resp.Data)
	}

	// Akun baru login dengan sandi template lalu dipaksa ganti sandi
	newToken := loginAndGetToken(t, engine, "baru@del.ac.id", "Del@11S23001")
	req := httptest.NewRequest(http.MethodGet, "/api/v1/documents", nil)
	req.Header.Set("Authorization", "Bearer "+newToken)
	w = httptest.NewRecorder()
	engine.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden || !strings.Contains(w.Body.String(), "password_change_required") {
		t.Fatalf("expected password_change_required, got %d: %s", w.Code, w.Body.String())
	}

	// Template CSV
	req = httptest.NewRequest(http.MethodGet, "/api/v1/admin/users/import/template", nil)
	req.Header.Set("Authorization", "Bearer "+saToken)
	w = httptest.NewRecorder()
	engine.ServeHTTP(w, req)
	if w.Code != http.StatusOK || !strings.HasPrefix(w.Body.String(), "nim_nip,name,email,role_key,prodi_code") {
		t.Fatalf("unexpected template response %d: %s", w.Code, w.Body.String())
	}
}

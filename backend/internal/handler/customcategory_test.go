package handler_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"

	"fite-arsip-api/internal/domain"
)

func TestDocumentHandler_CustomCategory(t *testing.T) {
	engine, db, _, _ := setupDocHandlerEnv(t)
	prodi := domain.Prodi{Code: "IF", Name: "S1 Informatika", IsActive: true}
	db.Create(&prodi)
	other := domain.Category{Name: "Lainnya", AllowsCustom: true, AllowedRoles: domain.AllRoles}
	db.Create(&other)
	dosen := seedUserForDoc(t, db, domain.RoleDosen, "dosen_lain@del.ac.id", "Password123", &prodi.ID)
	token := loginAndGetToken(t, engine, dosen.Email, "Password123")

	serve := func(w *httptest.ResponseRecorder, catID uint, custom string) *httptest.ResponseRecorder {
		body := new(bytes.Buffer)
		mw := multipart.NewWriter(body)
		_ = mw.WriteField("title", "Piagam Lomba")
		_ = mw.WriteField("category_id", fmt.Sprintf("%d", catID))
		if custom != "" {
			_ = mw.WriteField("custom_category", custom)
		}
		fw, _ := mw.CreateFormFile("file", "piagam.pdf")
		_, _ = fw.Write([]byte("%PDF-1.4 piagam"))
		_ = mw.Close()
		req := httptest.NewRequest("POST", "/api/v1/documents", body)
		req.Header.Set("Content-Type", mw.FormDataContentType())
		req.Header.Set("Authorization", "Bearer "+token)
		engine.ServeHTTP(w, req)
		return w
	}

	if w := serve(httptest.NewRecorder(), other.ID, ""); w.Code != http.StatusUnprocessableEntity && w.Code != http.StatusBadRequest {
		t.Fatalf("expected validation error without custom_category, got %d: %s", w.Code, w.Body.String())
	}

	w := serve(httptest.NewRecorder(), other.ID, "Sertifikat Pelatihan")
	if w.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", w.Code, w.Body.String())
	}
	var resp struct {
		Data struct {
			CustomCategory *string `json:"custom_category"`
			CategoryLabel  string  `json:"category_label"`
			Category       struct {
				Name         string `json:"name"`
				AllowsCustom bool   `json:"allows_custom"`
			} `json:"category"`
		} `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &resp)
	if resp.Data.CategoryLabel != "Sertifikat Pelatihan" || resp.Data.CustomCategory == nil ||
		resp.Data.Category.Name != "Lainnya" || !resp.Data.Category.AllowsCustom {
		t.Fatalf("unexpected response: %+v", resp.Data)
	}
}

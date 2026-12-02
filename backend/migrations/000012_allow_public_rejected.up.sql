-- Arsip mahasiswa wajib publik: saat ditolak BAAK berkas tetap visibility='public'
-- dengan verification_status='rejected' (hanya terlihat pemilik, BAAK, dan Super Admin).
-- Constraint lama hanya mengizinkan 'rejected' untuk berkas privat sehingga penolakan gagal (Error 3819).
ALTER TABLE documents DROP CHECK chk_documents_visibility;
ALTER TABLE documents ADD CONSTRAINT chk_documents_visibility CHECK (
  (visibility = 'private' AND (verification_status IS NULL OR verification_status = 'rejected'))
  OR
  (visibility = 'public' AND verification_status IS NOT NULL AND verification_status IN ('pending','approved','rejected'))
);

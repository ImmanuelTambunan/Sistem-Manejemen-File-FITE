-- Kembalikan berkas publik yang ditolak menjadi privat agar memenuhi constraint lama.
UPDATE documents SET visibility = 'private' WHERE visibility = 'public' AND verification_status = 'rejected';
ALTER TABLE documents DROP CHECK chk_documents_visibility;
ALTER TABLE documents ADD CONSTRAINT chk_documents_visibility CHECK (
  (visibility = 'private' AND (verification_status IS NULL OR verification_status = 'rejected'))
  OR
  (visibility = 'public' AND verification_status IS NOT NULL AND verification_status IN ('pending','approved'))
);

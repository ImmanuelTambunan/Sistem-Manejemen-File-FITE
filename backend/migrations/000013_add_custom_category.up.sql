-- Kategori "Lainnya": pengunggah dari semua peran dapat mengetik sendiri jenis berkasnya.
ALTER TABLE categories
  ADD COLUMN allows_custom TINYINT(1) NOT NULL DEFAULT 0 AFTER is_operational;

ALTER TABLE documents
  ADD COLUMN custom_category VARCHAR(100) NULL AFTER category_id;

INSERT INTO categories (name, allowed_roles, is_operational, allows_custom) VALUES
('Lainnya', JSON_ARRAY('super_admin','dekan','baak','kaprodi','dosen','mahasiswa'), 0, 1);

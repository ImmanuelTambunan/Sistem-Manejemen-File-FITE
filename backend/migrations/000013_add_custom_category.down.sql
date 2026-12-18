DELETE FROM categories WHERE name = 'Lainnya' AND allows_custom = 1
  AND NOT EXISTS (SELECT 1 FROM documents WHERE documents.category_id = categories.id);

ALTER TABLE documents DROP COLUMN custom_category;

ALTER TABLE categories DROP COLUMN allows_custom;

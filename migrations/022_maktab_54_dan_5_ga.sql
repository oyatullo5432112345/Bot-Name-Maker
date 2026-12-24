-- 022: 5-maktab xato bilan 54 raqami ostida ochilgan. Uni hamma ma'lumoti bilan 5 raqamiga o'tkazadi.
-- Bir martalik tuzatish: migrate.mjs ro'yxatiga ataylab qo'shilmagan, qo'lda ishga tushiriladi.
-- Hech qanday ma'lumot o'chmaydi. Qayta ishga tushirilsa yoki haqiqiy 54-maktab ochilsa — hech narsa qilmaydi.
BEGIN;

DO $$
DECLARE
  old_id CONSTANT int := 54;
  new_id CONSTANT int := 5;
  col record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM maktablar WHERE id = old_id AND nom = '5-maktab') THEN
    RAISE NOTICE 'O''tkaziladigan maktab topilmadi, hech narsa o''zgarmadi';
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM maktablar WHERE id = new_id) THEN
    RAISE EXCEPTION '%-raqamli maktab allaqachon bor', new_id;
  END IF;

  INSERT INTO maktablar
  SELECT (jsonb_populate_record(m, jsonb_build_object('id', new_id))).* FROM maktablar m WHERE id = old_id;

  FOR col IN
    SELECT c.table_name FROM information_schema.columns c
      JOIN information_schema.tables t USING (table_schema, table_name)
     WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
       AND c.column_name = 'maktab_id' AND c.data_type = 'integer'
  LOOP
    EXECUTE format('UPDATE %I SET maktab_id = $1 WHERE maktab_id = $2', col.table_name) USING new_id, old_id;
  END LOOP;

  DELETE FROM maktablar WHERE id = old_id;
END $$;

COMMIT;

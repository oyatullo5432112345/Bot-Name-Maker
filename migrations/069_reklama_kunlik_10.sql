-- Bir kunda 10 tagacha video. Chegara kengaygan payti bir marta: 3 tanga, 10 video. Keyin admin sahifadan o'zgartiradi.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'reklama_sozlama'::regclass AND conname = 'reklama_sozlama_kunlik_check' AND pg_get_constraintdef(oid) NOT LIKE '%10%') THEN
    ALTER TABLE reklama_sozlama DROP CONSTRAINT reklama_sozlama_kunlik_check;
    ALTER TABLE reklama_sozlama ADD CONSTRAINT reklama_sozlama_kunlik_check CHECK (kunlik BETWEEN 1 AND 10);
    UPDATE reklama_sozlama SET tanga = 3, kunlik = 10 WHERE id = 1;
  END IF;
END $$;

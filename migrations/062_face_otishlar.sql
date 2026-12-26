-- Bir odamning bir kundagi hamma o'tishlari: kalit "HH:MM:SS" (Toshkent), qiymat keldi | ketdi | kirish | chiqish | ''.
CREATE TABLE IF NOT EXISTS face_otishlar (
  login     TEXT  NOT NULL,
  sana      DATE  NOT NULL,
  maktab_id INT   NOT NULL,
  otishlar  JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (login, sana)
);

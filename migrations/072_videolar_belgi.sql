-- Sayt o'zi qo'shgan videolar belgisi: admin o'chirgan video qayta qo'shilmasin
CREATE TABLE IF NOT EXISTS videolar_belgi (
  fayl TEXT        PRIMARY KEY,
  vaqt TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

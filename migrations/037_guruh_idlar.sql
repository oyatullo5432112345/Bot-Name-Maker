-- Sinf guruhiga o'quvchilar ID ro'yxati bir marta yuboriladi. Guruh uzilib qayta ulansa ham takrorlanmasin.
CREATE TABLE IF NOT EXISTS guruh_idlar (
  chat_id    BIGINT      NOT NULL,
  class_id   UUID        NOT NULL,
  soni       INT         NOT NULL DEFAULT 0,
  boshlandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  yuborildi  TIMESTAMPTZ,
  PRIMARY KEY (chat_id, class_id)
);

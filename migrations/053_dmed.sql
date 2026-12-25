-- Ota-ona DMED (dhp.uz) hisobini ulagan bolalar. Token shifrlangan holda turadi, tashxis saqlanmaydi.
CREATE TABLE IF NOT EXISTS dmed_ulanishlar (
  login       TEXT        PRIMARY KEY,
  bemor       TEXT        NOT NULL,
  token       TEXT        NOT NULL,
  ulandi      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tekshirildi TIMESTAMPTZ,
  olindi      TIMESTAMPTZ,
  uzildi      TIMESTAMPTZ,
  xato        TEXT        NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS dmed_ulanishlar_navbat ON dmed_ulanishlar (tekshirildi) WHERE uzildi IS NULL;

// Joylashuv ustunlari: server ishga tushganda tekshiriladi. migrations/056_joylashuv.sql va 057_maktab_nuqtalari.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { tayyor as turniketTayyor } from "../turniket/schema.js";

export const joyTayyor = turniketTayyor.then(() => query(`
ALTER TABLE maktablar
  ADD COLUMN IF NOT EXISTS lat        DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng        DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS joy_radius INT         NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS joy_kim    TEXT        NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS joy_vaqt   TIMESTAMPTZ;
ALTER TABLE turniket_qurilmalar
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
CREATE TABLE IF NOT EXISTS face_planshetlar (
  maktab_id  INT         NOT NULL,
  id         TEXT        NOT NULL,
  nom        TEXT        NOT NULL DEFAULT '',
  lat        DOUBLE PRECISION,
  lng        DOUBLE PRECISION,
  aniqlik    INT,
  vaqt       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  xabar      DATE,
  PRIMARY KEY (maktab_id, id)
);
-- Toshloq tumani maktablari (OpenStreetMap, ODbL): faqat joyi belgilanmaganiga yoziladi
UPDATE maktablar m SET lat = v.lat, lng = v.lng, joy_radius = 500, joy_kim = 'OpenStreetMap', joy_vaqt = NOW()
  FROM (VALUES
  ('1-maktab', 40.48536, 71.76045), ('2-maktab', 40.48838, 71.75606), ('3-maktab', 40.47568, 71.77635),
  ('4-maktab', 40.50851, 71.76395), ('5-maktab', 40.5052, 71.75886), ('7-maktab', 40.49925, 71.73776),
  ('8-maktab', 40.49374, 71.78412), ('9-maktab', 40.49966, 71.80014), ('10-maktab', 40.52206, 71.79272),
  ('11-maktab', 40.49877, 71.81665), ('12-maktab', 40.4996, 71.83596), ('13-maktab', 40.46795, 71.83285),
  ('14-maktab', 40.52932, 71.82006), ('16-maktab', 40.52691, 71.85266), ('17-maktab', 40.51171, 71.89019),
  ('18-maktab', 40.56583, 71.88196), ('19-maktab', 40.56509, 71.87008), ('20-maktab', 40.59047, 71.89094),
  ('21-maktab', 40.56017, 71.84416), ('22-maktab', 40.57664, 71.84515), ('23-maktab', 40.59093, 71.91639),
  ('24-maktab', 40.62281, 71.87946), ('25-maktab', 40.48709, 71.76876), ('26-maktab', 40.53548, 71.86819),
  ('28-maktab', 40.48288, 71.78778), ('29-maktab', 40.60044, 71.86248), ('30-maktab', 40.55151, 71.79099),
  ('31-maktab', 40.5759, 71.77974), ('32-maktab', 40.5884, 71.77807), ('33-maktab', 40.53651, 71.76585),
  ('34-maktab', 40.56308, 71.7579), ('35-maktab', 40.57907, 71.76077), ('36-maktab', 40.53378, 71.75453),
  ('37-maktab', 40.5236, 71.75473), ('41-maktab', 40.57605, 71.83341), ('44-maktab', 40.55794, 71.88386),
  ('47-maktab', 40.54997, 71.76934), ('49-maktab', 40.46955, 71.78438), ('51-maktab', 40.51398, 71.87838)
  ) AS v(nom, lat, lng)
 WHERE m.nom = v.nom AND m.lat IS NULL AND m.joy_vaqt IS NULL AND m.deleted_at IS NULL;
`)).catch((err) => logger.error({ err }, "Joylashuv ustunlarini qo'shishda xato"));

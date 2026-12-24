-- Maktabda Face ID plansheti bormi. NULL: Face ID yozuvlaridan avtomatik aniqlanadi.
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS planshet_bor BOOLEAN;

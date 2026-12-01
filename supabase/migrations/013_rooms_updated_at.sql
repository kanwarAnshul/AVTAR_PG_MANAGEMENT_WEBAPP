-- ============================================================
-- 013_rooms_updated_at.sql
-- Repair live databases where rooms.updated_at is missing while
-- trg_rooms_updated_at still exists. Without this column any owner
-- room edit fails with "record new has no field updated_at".
-- Safe to re-run.
-- ============================================================

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Keep existing rows valid after the backfill.
UPDATE public.rooms SET updated_at = NOW() WHERE updated_at IS NULL;

-- Verification:
-- SELECT column_name FROM information_schema.columns
--   WHERE table_schema='public' AND table_name='rooms' AND column_name='updated_at';

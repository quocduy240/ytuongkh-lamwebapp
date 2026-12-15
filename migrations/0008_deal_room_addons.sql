-- =========================================================================
-- Migration 0008: Deal Room 2.0 Add-ons, Revision Counter & X-Ray Source Link
-- Safe append-only migration (preserves all existing deal_rooms rows)
-- =========================================================================

ALTER TABLE deal_rooms ADD COLUMN addons_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE deal_rooms ADD COLUMN selected_addon_ids_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE deal_rooms ADD COLUMN revision_round_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deal_rooms ADD COLUMN revision_round_limit INTEGER NOT NULL DEFAULT 2;
ALTER TABLE deal_rooms ADD COLUMN source_audit_id TEXT NOT NULL DEFAULT '';

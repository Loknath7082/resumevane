-- Migration 0001: Create passes table for Magic Pass system
-- Phase 2: Paid Mode Launch

BEGIN TRANSACTION;

CREATE TABLE IF NOT EXISTS passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  credits INTEGER NOT NULL DEFAULT 7,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_passes_token_hash ON passes(token_hash);

COMMIT;
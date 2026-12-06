CREATE TABLE IF NOT EXISTS gold_bill_media (
  bill_id TEXT NOT NULL REFERENCES gold_bills(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES media(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bill_id, media_id)
);
CREATE INDEX IF NOT EXISTS idx_gold_bill_media_bill ON gold_bill_media(bill_id, sort_order);

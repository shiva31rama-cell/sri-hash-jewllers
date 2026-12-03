CREATE TABLE IF NOT EXISTS bill_sequences (
  series TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (series, financial_year)
);

CREATE TABLE IF NOT EXISTS gold_bills (
  id TEXT PRIMARY KEY,
  bill_number TEXT NOT NULL UNIQUE,
  bill_type TEXT NOT NULL CHECK (bill_type IN ('estimate', 'tax_invoice')),
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'void')),
  customer_name TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  item_name TEXT NOT NULL,
  net_gold_weight REAL NOT NULL,
  purity_label TEXT NOT NULL,
  fineness_ppt REAL NOT NULL,
  rate_basis TEXT NOT NULL CHECK (rate_basis IN ('24k999', 'selected_purity')),
  rate_per_gram REAL NOT NULL,
  base_gold_value REAL NOT NULL,
  taxable_value REAL NOT NULL,
  gst_amount REAL NOT NULL DEFAULT 0,
  grand_total REAL NOT NULL,
  image_media_id TEXT REFERENCES media(id) ON DELETE SET NULL,
  bill_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gold_bills_created ON gold_bills(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gold_bills_status ON gold_bills(status, created_at DESC);

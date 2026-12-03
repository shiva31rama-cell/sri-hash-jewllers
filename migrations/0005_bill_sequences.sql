CREATE TABLE IF NOT EXISTS bill_sequences (
  series TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(series, financial_year)
);

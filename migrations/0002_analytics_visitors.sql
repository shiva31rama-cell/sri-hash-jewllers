CREATE TABLE IF NOT EXISTS analytics_visitors (
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  PRIMARY KEY(day, visitor_hash)
);
CREATE INDEX IF NOT EXISTS idx_analytics_visitors_day ON analytics_visitors(day);

CREATE TABLE IF NOT EXISTS public_submission_attempts (
  id TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  submission_type TEXT NOT NULL CHECK (submission_type IN ('booking', 'feedback')),
  attempted_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_public_submission_attempts_ip_type_time
  ON public_submission_attempts(ip_hash, submission_type, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_public_submission_attempts_time
  ON public_submission_attempts(attempted_at);

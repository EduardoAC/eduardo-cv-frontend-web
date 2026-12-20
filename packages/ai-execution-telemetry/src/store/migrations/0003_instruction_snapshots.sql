-- telemetry.sqlite v3: the always-loaded telemetry instruction lines that applied when each prompt ran, per
-- instruction file of the project config. No text: the bytes and count of the matched lines and a checksum.
-- source: capture (the file when the prompt was captured), git (the file in the project's history at the
-- prompt's start), rollout (the lines the client's own transcript shows), unresolved (bytes NULL, with a reason).
-- Kept when a session is re-indexed: a snapshot records what applied then, which re-reading files cannot.
CREATE TABLE instruction_snapshots (
  prompt_id TEXT NOT NULL,
  client TEXT NOT NULL,
  file TEXT NOT NULL,
  bytes INTEGER CHECK (bytes IS NULL OR bytes >= 0),
  lines INTEGER CHECK (lines IS NULL OR lines >= 0),
  sha256 TEXT,
  source TEXT NOT NULL CHECK (source IN ('capture', 'git', 'rollout', 'unresolved')),
  reason TEXT,
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (prompt_id, file),
  CHECK ((source = 'unresolved') = (bytes IS NULL))
) STRICT;

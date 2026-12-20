-- telemetry.sqlite v2: linear context storage (contract facts/v0, rule "storage").
-- Each context segment is stored once per (stream, content_key); requests keep only their split offsets;
-- cache-read carry is aggregated per (prompt, node, measure). No per-request x per-segment rows anywhere.
-- Deprecated, left in place and unused: segments and node_aggregates from 0001.

-- One row per context segment of a stream (a context chain). Its context membership is the stream's
-- requests with added_seq <= seq < removed_seq. Output blocks are segments too: output_request emits them
-- and they join the context at the stream's next request.
CREATE TABLE context_segments (
  stream TEXT NOT NULL,
  content_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  origin TEXT,
  added_request TEXT NOT NULL,
  removed_request TEXT,
  output_request TEXT,
  cached_request TEXT,
  added_seq INTEGER NOT NULL,
  removed_seq INTEGER,
  position INTEGER NOT NULL,
  est_size INTEGER NOT NULL CHECK (est_size >= 0),
  bytes INTEGER,
  PRIMARY KEY (stream, content_key)
) STRICT;
CREATE INDEX context_segments_live ON context_segments(stream, added_seq, removed_seq);
CREATE INDEX context_segments_origin ON context_segments(origin);

-- One row per request: where it sits in its stream and the split offsets of its context, in tokens:
-- [0, retained_end) is carried from the previous request; [0, read_end) cache read, then 1h writes,
-- 5m writes and uncached up to input_end. Rebuilds and shrinks are recorded here, not as rows.
CREATE TABLE request_splits (
  request_id TEXT PRIMARY KEY REFERENCES nodes(id),
  prompt_id TEXT NOT NULL REFERENCES nodes(id),
  stream TEXT NOT NULL,
  seq INTEGER NOT NULL,
  at TEXT,
  retained_end INTEGER NOT NULL,
  read_end INTEGER NOT NULL,
  write_1h_end INTEGER NOT NULL,
  write_5m_end INTEGER NOT NULL,
  input_end INTEGER NOT NULL,
  output INTEGER NOT NULL,
  ttl_reported INTEGER NOT NULL CHECK (ttl_reported IN (0, 1)),
  rebuild INTEGER NOT NULL DEFAULT 0 CHECK (rebuild >= 0),
  rebuild_reason TEXT CHECK (rebuild_reason IN ('ttl_expiry', 'prefix_change', 'compaction', 'unknown')),
  shrink TEXT CHECK (shrink IN ('compaction', 'thinking_dropped')),
  shared INTEGER NOT NULL DEFAULT 0 CHECK (shared >= 0),
  calibration TEXT CHECK (calibration IS NULL OR json_valid(calibration)),
  UNIQUE (stream, seq),
  CHECK (read_end <= write_1h_end AND write_1h_end <= write_5m_end AND write_5m_end <= input_end)
) STRICT;
CREATE INDEX request_splits_prompt ON request_splits(prompt_id);

-- Materialised totals per (prompt, node, measure). scope: native facts of the prompt's requests in the
-- node's subtree. origin: shares of the content the node (or an @bucket such as <agent>/@harness,
-- <agent>/@shared, <agent>/@rebuild:<cause>) originated, incurred in the prompt's requests, carry included.
CREATE TABLE prompt_node_aggregates (
  prompt_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  view TEXT NOT NULL CHECK (view IN ('scope', 'origin')),
  measure TEXT NOT NULL,
  unit TEXT NOT NULL,
  value REAL,
  method TEXT NOT NULL CHECK (method IN ('native', 'derived', 'apportioned', 'estimate')),
  coverage TEXT NOT NULL CHECK (coverage IN ('full', 'partial', 'none')),
  facts INTEGER NOT NULL,
  computed_at TEXT NOT NULL,
  PRIMARY KEY (prompt_id, node_id, view, measure)
) STRICT;
CREATE INDEX prompt_node_aggregates_node ON prompt_node_aggregates(node_id, view);

-- Incremental indexing: the parser and context state at the checkpoint (small JSON, no content).
ALTER TABLE index_checkpoints ADD COLUMN state TEXT CHECK (state IS NULL OR json_valid(state));

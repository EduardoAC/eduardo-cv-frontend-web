-- telemetry.sqlite v1: measure-agnostic facts over an attribution tree (contract facts/v0).
-- Additive only: later migrations add tables, columns or indexes; this file never changes once locked.

CREATE TABLE schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  applied_at TEXT NOT NULL
) STRICT;

-- Attribution tree: workflow > prompt > phase > agent > skill > tool > request > segment.
-- parent_id is the scope; origin_id is the node whose content a segment carries.
CREATE TABLE nodes (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES nodes(id),
  kind TEXT NOT NULL CHECK (kind IN ('workflow', 'prompt', 'phase', 'agent', 'skill', 'tool', 'request', 'segment')),
  origin_id TEXT REFERENCES nodes(id),
  client TEXT,
  provider TEXT,
  model TEXT,
  started_at TEXT,
  finished_at TEXT,
  tags TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(tags))
) STRICT;
CREATE INDEX nodes_parent ON nodes(parent_id);
CREATE INDEX nodes_origin ON nodes(origin_id) WHERE origin_id IS NOT NULL;
CREATE INDEX nodes_kind ON nodes(kind, started_at);

-- One row per (node, measure). Requests hold native values; segments hold shares that sum to them.
CREATE TABLE facts (
  node_id TEXT NOT NULL REFERENCES nodes(id),
  measure TEXT NOT NULL,
  unit TEXT NOT NULL,
  value REAL,
  method TEXT NOT NULL CHECK (method IN ('native', 'derived', 'apportioned', 'estimate')),
  coverage TEXT NOT NULL CHECK (coverage IN ('full', 'partial', 'none')),
  reason TEXT,
  estimator TEXT,
  PRIMARY KEY (node_id, measure),
  CHECK ((value IS NULL) = (coverage = 'none')),
  CHECK ((reason IS NULL) = (coverage = 'full'))
) STRICT;
CREATE INDEX facts_measure ON facts(measure);

-- Context and output segments of a request. content_key identifies the same content across requests.
CREATE TABLE segments (
  node_id TEXT PRIMARY KEY REFERENCES nodes(id),
  request_id TEXT NOT NULL REFERENCES nodes(id),
  side TEXT NOT NULL CHECK (side IN ('input', 'output')),
  seq INTEGER NOT NULL,
  content_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  bytes INTEGER,
  tokens_estimate INTEGER,
  rebuild TEXT CHECK (rebuild IN ('ttl_expiry', 'prefix_change', 'compaction')),
  UNIQUE (request_id, side, seq)
) STRICT;
CREATE INDEX segments_content ON segments(content_key);

-- Materialised totals per node: scope (requests in the subtree) and origin (segments it originated).
CREATE TABLE node_aggregates (
  node_id TEXT NOT NULL REFERENCES nodes(id),
  view TEXT NOT NULL CHECK (view IN ('scope', 'origin')),
  measure TEXT NOT NULL,
  unit TEXT NOT NULL,
  value REAL,
  method TEXT NOT NULL CHECK (method IN ('native', 'derived', 'apportioned', 'estimate')),
  coverage TEXT NOT NULL CHECK (coverage IN ('full', 'partial', 'none')),
  estimated_share REAL,
  facts INTEGER NOT NULL,
  computed_at TEXT NOT NULL,
  PRIMARY KEY (node_id, view, measure)
) STRICT;

-- Incremental indexing: how far each source (a transcript) has been read.
CREATE TABLE index_checkpoints (
  source TEXT PRIMARY KEY,
  client TEXT NOT NULL,
  path TEXT NOT NULL,
  adapter TEXT NOT NULL,
  byte_offset INTEGER NOT NULL DEFAULT 0,
  size INTEGER,
  mtime_ms INTEGER,
  head_sha256 TEXT,
  updated_at TEXT NOT NULL
) STRICT;

-- Telemetry self-cost per prompt (an estimate). seq orders revisions: the latest record moves last.
CREATE TABLE self_cost (
  prompt_id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL UNIQUE,
  client TEXT NOT NULL,
  provider TEXT,
  started_at TEXT,
  recorded_at TEXT NOT NULL,
  estimator TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('native', 'derived', 'apportioned', 'estimate')),
  coverage TEXT NOT NULL CHECK (coverage IN ('full', 'partial', 'none')),
  reason TEXT,
  requests INTEGER,
  telemetry_calls INTEGER,
  telemetry_results INTEGER,
  telemetry_work INTEGER CHECK (telemetry_work IN (0, 1)),
  instruction_tokens INTEGER
) STRICT;
CREATE INDEX self_cost_started ON self_cost(started_at);

-- Per part and measure: instructions, tools, total (telemetry) and prompt (the prompt's own total).
CREATE TABLE self_cost_facts (
  prompt_id TEXT NOT NULL REFERENCES self_cost(prompt_id),
  part TEXT NOT NULL CHECK (part IN ('instructions', 'tools', 'total', 'prompt')),
  measure TEXT NOT NULL,
  unit TEXT NOT NULL,
  value REAL,
  PRIMARY KEY (prompt_id, part, measure)
) STRICT;

import { createHash } from 'node:crypto';

export const selectedPromptSql = `CASE
  WHEN json_extract(live, '$.finished') IS NOT NULL OR history IS NULL THEN live
  ELSE history END`;
const fields = ['category', 'provider', 'servedModel', 'reportedModel', 'configuredModel', 'reasoning', 'repositoryCommit', 'intent', 'domain', 'contentType', 'complexity'];
export const cohortIndexFields = new Set(fields);

export function cohortValueSql(name) {
  if (name === 'id' || name === 'workflow' || name === 'manifest') return name;
  if (!cohortIndexFields.has(name)) throw Error('Unknown cohort field.');
  return `json_extract(${selectedPromptSql}, '$.${name}')`;
}

const versionTwo = `
  UPDATE prompts SET started = json_extract(${selectedPromptSql}, '$.started'),
    outcome = json_extract(${selectedPromptSql}, '$.outcome')
    WHERE started IS NOT json_extract(${selectedPromptSql}, '$.started')
      OR outcome IS NOT json_extract(${selectedPromptSql}, '$.outcome');
  CREATE TABLE ledger_migrations (
    version INTEGER PRIMARY KEY, checksum TEXT NOT NULL, applied_utc TEXT NOT NULL
  ) STRICT;
  CREATE TABLE ledger_changes (
    revision INTEGER PRIMARY KEY, kind TEXT NOT NULL, subject TEXT NOT NULL
  ) STRICT;
  CREATE TRIGGER ledger_prompt_added AFTER INSERT ON prompts BEGIN
    INSERT INTO ledger_changes(kind, subject) VALUES ('prompt', NEW.id);
  END;
  CREATE TRIGGER ledger_prompt_changed AFTER UPDATE ON prompts
    WHEN OLD.history IS NOT NEW.history OR OLD.live IS NOT NEW.live OR OLD.manifest IS NOT NEW.manifest BEGIN
    INSERT INTO ledger_changes(kind, subject) VALUES ('prompt', NEW.id);
  END;
  CREATE TRIGGER ledger_import_added AFTER INSERT ON imports BEGIN
    INSERT INTO ledger_changes(kind, subject) VALUES ('import', NEW.id);
  END;
  CREATE TRIGGER ledger_improvement_added AFTER INSERT ON improvements BEGIN
    INSERT INTO ledger_changes(kind, subject) VALUES ('improvement', NEW.id);
  END;
  CREATE TABLE prompt_originals (
    prompt TEXT PRIMARY KEY REFERENCES prompts(id), sha256 TEXT NOT NULL, basis TEXT NOT NULL
  ) STRICT;
  CREATE TABLE prompt_invocations (
    prompt TEXT NOT NULL REFERENCES prompts(id), id TEXT NOT NULL, parent TEXT,
    kind TEXT NOT NULL, capability TEXT NOT NULL, version TEXT,
    document TEXT NOT NULL CHECK (json_valid(document)),
    PRIMARY KEY(prompt, id)
  ) STRICT;
  CREATE INDEX invocation_capability ON prompt_invocations(capability, version, prompt);
  CREATE TRIGGER ledger_invocation_added AFTER INSERT ON prompt_invocations BEGIN
    INSERT INTO ledger_changes(kind, subject) VALUES ('invocation', NEW.prompt);
  END;
  CREATE TRIGGER ledger_invocation_changed AFTER UPDATE ON prompt_invocations
    WHEN OLD.document IS NOT NEW.document OR OLD.version IS NOT NEW.version BEGIN
    INSERT INTO ledger_changes(kind, subject) VALUES ('invocation', NEW.prompt);
  END;
  CREATE TABLE prompt_capabilities (
    prompt TEXT NOT NULL REFERENCES prompts(id), capability TEXT NOT NULL,
    PRIMARY KEY(prompt, capability)
  ) STRICT;
  CREATE INDEX prompt_capability_lookup ON prompt_capabilities(capability, prompt);
  INSERT OR IGNORE INTO prompt_capabilities
    SELECT prompts.id, item.value FROM prompts, json_each(${selectedPromptSql}, '$.capabilities') item
    WHERE item.type = 'text';
  CREATE TABLE manifest_definitions (
    manifest TEXT NOT NULL REFERENCES manifests(id), source TEXT NOT NULL, version TEXT NOT NULL,
    PRIMARY KEY(manifest, source)
  ) STRICT;
  CREATE INDEX manifest_definition_lookup ON manifest_definitions(source, version, manifest);
  INSERT OR IGNORE INTO manifest_definitions
    SELECT manifests.id, item.key, item.value FROM manifests, json_each(manifests.document, '$.files') item
    WHERE item.type = 'text';
  CREATE TRIGGER sync_manifest_definitions AFTER INSERT ON manifests BEGIN
    INSERT INTO manifest_definitions
      SELECT NEW.id, item.key, item.value FROM json_each(NEW.document, '$.files') item WHERE item.type = 'text';
  END;
  ${['INSERT', 'UPDATE'].map(action => `
    CREATE TRIGGER sync_prompt_capabilities_${action.toLowerCase()} AFTER ${action} ON prompts BEGIN
      DELETE FROM prompt_capabilities WHERE prompt = NEW.id;
      INSERT OR IGNORE INTO prompt_capabilities
        SELECT selected.id, item.value FROM prompts selected, json_each(${selectedPromptSql}, '$.capabilities') item
        WHERE selected.id = NEW.id AND item.type = 'text';
    END;
  `).join('')}
  ${fields.map(name => `CREATE INDEX prompt_${name} ON prompts(${cohortValueSql(name)}, started, id);`).join('\n')}
`;

// Version 3: per-model usage. Every prompt document (history and live) and every agent invocation gets
// modelUsage. Existing records were served by at most one recorded model, so the single-model form is
// exact: the served (or reported) model, or "unattributed", carries the whole measured total. Records
// without a measured total get null. Codex prompts with private agent traces are refined per request by
// backfill-model-usage.mjs; Claude prompts by replaying their transcripts.
const singleModel = (column, model, requests, usage) => `json_set(${column}, '$.modelUsage',
  CASE WHEN json_type(${column}, '${usage}.total_tokens') = 'integer' THEN json_object(
    coalesce(${model}, 'unattributed'),
    json_object('requests', ${requests}, 'usage', json_extract(${column}, '${usage}'),
      'estimatedCost', NULL, 'currency', NULL, 'costReason', 'No approved rate evidence'))
  ELSE json('null') END)`;
const promptModel = (column) => `coalesce(json_extract(${column}, '$.servedModel'), json_extract(${column}, '$.reportedModel'))`;
const versionThree = `
  UPDATE prompts SET history = ${singleModel('history', promptModel('history'), "json_extract(history, '$.requests')", '$.usage')}
    WHERE history IS NOT NULL AND json_type(history, '$.modelUsage') IS NULL;
  UPDATE prompts SET live = ${singleModel('live', promptModel('live'), "json_extract(live, '$.requests')", '$.usage')}
    WHERE live IS NOT NULL AND json_type(live, '$.modelUsage') IS NULL;
  UPDATE prompt_invocations SET document = ${singleModel('document', "json_extract(document, '$.model')", 'NULL', '$.exclusiveUsage')}
    WHERE kind = 'agent' AND json_type(document, '$.modelUsage') IS NULL;
`;

export const migrations = [
  { version: 2, sql: versionTwo, checksum: createHash('sha256').update(versionTwo).digest('hex') },
  { version: 3, sql: versionThree, checksum: createHash('sha256').update(versionThree).digest('hex') },
];
export const ledgerVersion = migrations[migrations.length - 1].version;

export function migrationAudit(db) {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version === 1) return { version, migrations: [] };
  if (version !== ledgerVersion) throw Error('Unsupported ledger version.');
  const audit = db.prepare('SELECT version, checksum FROM ledger_migrations ORDER BY version').all();
  if (audit.length !== migrations.length || audit.some((entry, index) =>
    entry.version !== migrations[index].version || entry.checksum !== migrations[index].checksum)) {
    throw Error('Ledger migration checksum differs from the supported schema.');
  }
  return { version, migrations: audit };
}

export function applyMigrations(db) {
  let version = db.prepare('PRAGMA user_version').get().user_version;
  for (const migration of migrations) {
    if (version >= migration.version) continue;
    if (migration.version !== version + 1) throw Error('Unsupported prior ledger version.');
    db.exec(migration.sql);
    db.prepare('INSERT INTO ledger_migrations VALUES (?, ?, ?)').run(
      migration.version, migration.checksum, new Date().toISOString());
    db.exec('PRAGMA user_version = ' + migration.version);
    version = migration.version;
  }
  return migrationAudit(db);
}

export function initializeLedgerV1(db) {
  db.exec(`
      CREATE TABLE IF NOT EXISTS manifests (id TEXT PRIMARY KEY, document TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS prompts (
        id TEXT PRIMARY KEY, workflow TEXT NOT NULL, started TEXT NOT NULL, outcome TEXT NOT NULL,
        manifest TEXT REFERENCES manifests(id), history TEXT CHECK (history IS NULL OR json_valid(history)),
        live TEXT CHECK (live IS NULL OR json_valid(live))
      ) STRICT;
      CREATE INDEX IF NOT EXISTS prompt_started ON prompts(started, id);
      CREATE INDEX IF NOT EXISTS prompt_workflow ON prompts(workflow);
      CREATE INDEX IF NOT EXISTS prompt_manifest ON prompts(manifest);
      CREATE TABLE IF NOT EXISTS imports (id TEXT PRIMARY KEY, document TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS improvements (
        id TEXT NOT NULL, version INTEGER NOT NULL, experiment TEXT NOT NULL, document TEXT NOT NULL,
        PRIMARY KEY(id, version)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS improvement_prompts (
        id TEXT NOT NULL, version INTEGER NOT NULL, prompt TEXT NOT NULL REFERENCES prompts(id),
        purpose TEXT NOT NULL, PRIMARY KEY(id, version, prompt, purpose),
        FOREIGN KEY (id, version) REFERENCES improvements(id, version)
      ) STRICT;
      PRAGMA user_version = 1;
      `);
}

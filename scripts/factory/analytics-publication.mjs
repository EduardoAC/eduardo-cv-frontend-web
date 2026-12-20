import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { approvedPromptSlugsThrough, existingPublicSlugs, matchesPublishedRoot, publicationRows, publicVersion } from './analytics-projection.mjs';
import { atomicWrite, privateDirectory, privateFile } from './execution-store.mjs';
import { getPrompt } from './evolution-ledger.mjs';
import { readTelemetryExport } from './telemetry-export.mjs';

const root = new URL('../../', import.meta.url);
const registry = JSON.parse(fs.readFileSync(new URL('schemas/factory-analytics-registry.json', root), 'utf8'));
const inventory = JSON.parse(fs.readFileSync(new URL('content/factory/inventory-v1.1.0.json', root), 'utf8'));
const schemaVersion = registry.registryVersion;
const hash = input => createHash('sha256').update(input).digest('hex');
const hex = /^[a-f0-9]{64}$/;
const blobName = /^assets\/([a-f0-9]{64})\.json$/;
const secret = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-[a-zA-Z0-9_-]{24,}|gh[pousr]_[a-zA-Z0-9]{30,}|AKIA[A-Z0-9]{16})\b/;
const encode = value => JSON.stringify(value) + '\n';
const structuralSources = ['scripts/factory/analytics-projection.mjs', 'scripts/factory/analytics-publication.mjs',
  'scripts/factory/classify-history.mjs', 'scripts/factory/classification-rules.json',
  'schemas/factory-analytics-registry.json', 'content/factory/archive-v1.json', 'content/factory/evolution-v1.1.0.json',
  'content/factory/evolution-evidence-v1.json', 'content/factory/inventory-v1.1.0.json',
  'content/factory/execution-breakdown-approvals.json', 'scripts/factory/telemetry-export.mjs',
  'scripts/factory/execution-breakdown.mjs', 'scripts/factory/execution-breakdown-schema.mjs'];
const mapKeys = value => value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : [];
const num = value => Number.isSafeInteger(value) && value >= 0;
const exact = (value, fields) => mapKeys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
const utc = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;

const topLevelFields = {
  archive: ['sourceCoverage', 'metricCoverage'],
  'prompt-detail': ['workflowVersion'],
  'overview-original-consumption': ['sourceCutoffUtc'],
  'overview-original-agents': ['sourceCutoffUtc'],
  'overview-original-prompts': ['sourceCutoffUtc'],
  // Added with export/v1.2: optional, so a release published before them stays valid.
  'token-attribution': ['selfCostTrend', 'workflows'],
};
const allowedValues = new Set(registry.datasets.flatMap(row => [
  ...row.requiredPayloadFields, ...(row.rowFields ?? []), ...(row.pointFields ?? []),
  ...(row.disclosureFields ?? []), ...(row.sliceFields ?? []),
]));
for (const key of [
  ...registry.sharedEnvelope.coverageFields, 'day', 'week', 'month', 'approvedStartedAt',
  'from', 'through', 'sourceCutoffUtc', 'sourceCoverage', 'metricCoverage', 'label', 'duration', 'model', 'totalTokens', 'reasoningTokens',
  'inputTokens', 'cachedInputTokens', 'uncachedInputTokens', 'outputTokens', 'exclusiveTokens', 'inclusiveTokens',
  'unallocatedTokens', 'exclusiveEstimatedCost', 'inclusiveEstimatedCost', 'unallocatedEstimatedCost', 'currency',
  'basis', 'parent', 'id', 'provider', 'outcome', 'version', 'versions', 'duration', 'contextBytes', 'workflowVersion',
  'observedUsage', 'failureCount', 'retryCount', 'directInvocationCount', 'changedOn', 'investmentTokens',
  'tokensSavedPerAcceptedExecution', 'executionsToRecover', 'sampleSize', 'effort', 'cache',
  'rubric', 'quality', 'status', 'baseline', 'candidate', 'estimatedSavings', 'count', 'costMethod', 'reason', 'dimension', 'attributionBasis', 'direction',
  'schema', 'generatedAt', 'exportDigest', 'cacheWriteTokens', 'cacheHitRatio', 'cacheRebuild', 'selfCost', 'share',
  'sharedShare', 'p50', 'p90', 'max', 'ceiling', 'enforced', 'calibration', 'kinds',
  'selfCostTrend', 'step', 'at', 'days', 'periods', 'period', 'prompts', 'selfCostTokens', 'medianPromptShare', 'workflows',
  'medianTokens', 'p90Tokens', 'maxTokens', 'top', 'rank',
]) allowedValues.add(key);
for (const kind of ['agents', 'skills', 'tools']) {
  topLevelFields[kind + '-overview'] = ['name', 'version', 'dateRange', 'observedUsage', 'estimatedCost', 'failureCount', 'retryCount', 'directInvocationCount'];
}
const contractByPath = new Map();
for (const entry of registry.datasets) {
  if (entry.id === 'manifest') continue;
  const kind = entry.file.split('/')[0];
  const files = entry.file.includes('<public-slug>') ? Array.from(existingPublicSlugs, slug => entry.file.replace('<public-slug>', slug))
    : entry.file.includes('<slug>') ? inventory.entities.filter(entity => entity.kind === kind)
      .map(entity => entry.file.replace('<slug>', entity.slug))
      : [entry.file];
  for (const filename of files) contractByPath.set(filename, entry);
}

function checkCoverage(value) {
  const keys = registry.sharedEnvelope.coverageFields;
  if (!keys.every(key => num(value?.[key]))
    || value.eligibleCount !== value.measuredCount + value.provisionalCount + value.unknownCount) {
    throw Error('Dataset coverage does not reconcile.');
  }
}

const moneyAmounts = new Set(['estimatedCost', 'estimatedCostSum', 'meanEstimatedCost', 'perMeasuredExecutionCost',
  'exclusiveEstimatedCost', 'inclusiveEstimatedCost', 'unallocatedEstimatedCost', 'actualCost', 'actualExpenditure', 'estimatedSavings']);
const envelopeFields = [...registry.sharedEnvelope.required, 'logicalPath'];
const stableEnvelope = value => ({ logicalPath: value.logicalPath, scope: value.scope, units: value.units,
  method: value.method, coverage: value.coverage, payload: value.payload });

function checkValues(value, scope) {
  if (Array.isArray(value)) {
    value.forEach(entry => checkValues(entry, scope));
    return;
  }
  if (typeof value === 'string' && secret.test(value)) throw Error('Sensitive value in public dataset ' + scope);
  for (const key of mapKeys(value)) {
    const entry = value[key];
    if (!allowedValues.has(key)) throw Error('Unapproved field in public dataset ' + scope);
    if (typeof entry === 'number' && (!Number.isFinite(entry) || entry < 0)) throw Error('Invalid public amount in ' + scope);
    if (key === 'version' && entry !== null && (typeof entry !== 'string' || !publicVersion.test(entry))) {
      throw Error('Unsupported public version identifier in ' + scope);
    }
    if (moneyAmounts.has(key) && entry !== null) {
      throw Error('Unsupported monetary estimate in ' + scope);
    }
    if (key === 'coverage' || key === 'costCoverage') checkCoverage(entry);
    checkValues(entry, scope);
  }
}

function fields(record, required, scope) {
  if (!required.every(field => record && Object.hasOwn(record, field))) throw Error('Missing required dataset fields in ' + scope);
}

function checkDisclosure(key, payload, approved) {
  const disclosure = payload?.originalPromptDisclosure;
  if (disclosure?.status === 'approved') {
    const { originalFirstRunTextIfApproved, approvedContentDigestIfApproved } = disclosure;
    if (typeof originalFirstRunTextIfApproved !== 'string'
      || hash(originalFirstRunTextIfApproved) !== approvedContentDigestIfApproved
      || approved?.get(key.split('/')[1])?.approvedContentDigestIfApproved !== approvedContentDigestIfApproved) {
      throw Error('Missing exact first-run disclosure approval for ' + key);
    }
  } else if (!exact(disclosure, ['status']) || disclosure.status !== 'withheld') {
    throw Error('Invalid withheld disclosure state for ' + key);
  }
}

// Match a logical path to its registry definition regardless of which slugs exist today.
function templateContract(key) {
  const segments = key.split('/');
  return registry.datasets.find(entry => {
    if (entry.id === 'manifest') return false;
    const template = entry.file.split('/');
    return template.length === segments.length && template.every((part, index) =>
      part === segments[index] || (/^<(?:public-)?slug>$/.test(part) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(segments[index])));
  });
}

function checkPayload(key, payload, approved, contract = contractByPath.get(key)) {
  if (!contract) throw Error('Unexpected public dataset path.');
  fields(payload, contract.requiredPayloadFields, key);
  const allowed = new Set([...contract.requiredPayloadFields, ...(topLevelFields[contract.id] ?? [])]);
  if (mapKeys(payload).some(field => !allowed.has(field))) throw Error('Unexpected public payload field in ' + key);
  if (contract.periods) {
    fields(payload.periods, contract.periods, key);
    for (const p of contract.periods) {
      if (!Array.isArray(payload.periods[p])) throw Error('Invalid dataset periods at ' + key);
      for (const row of payload.periods[p]) {
        fields(row, contract.pointFields, key);
        if (!utc(row.bucketStartUtc) || !utc(row.bucketEndUtc) || row.bucketStartUtc >= row.bucketEndUtc) {
          throw Error('Invalid public UTC period at ' + key);
        }
        if (num(row.trackedPromptCount) && num(row.measuredPromptCount)) {
          // A single-model point may hold a helper model's share of tokens from prompts counted under their
          // dominant model, so tokens without a measured prompt are valid there and nowhere else.
          const tokenShare = typeof row.modelId === 'string' && row.modelId !== 'all' && num(row.tokenSum);
          if (row.measuredPromptCount > row.trackedPromptCount
            || (row.measuredPromptCount === 0 ? row.meanTokens !== null || (row.tokenSum !== null && !tokenShare)
              : row.meanTokens !== row.tokenSum / row.measuredPromptCount)) throw Error('Unreconciled period counts at ' + key);
        }
      }
    }
  }
  if (contract.rowFields) {
    const present = ['prompts', 'capabilities', 'relationships', 'agents'].filter(name => Object.hasOwn(payload, name));
    if (!present.length || present.some(name => !Array.isArray(payload[name]))) throw Error('Invalid dataset rows at ' + key);
    for (const name of present) payload[name].forEach(row => fields(row, contract.rowFields, key));
  }
  if (contract.sliceFields) {
    for (const row of payload.slices) fields(row, contract.sliceFields, key);
    if (payload.slices.reduce((n, row) => n + row.value, payload.unallocated ?? 0) !== payload.total) {
      throw Error('Original Evolution disjoint slices differ from total.');
    }
  }
  if (contract.publishedOnly) {
    const expected = key.split('/')[1];
    if (payload.publicSlug !== expected || !exact(payload.orchestrator, ['provider', 'model'])
      || typeof payload.orchestrator.provider !== 'string' || !payload.orchestrator.provider
      || (payload.orchestrator.model !== null && typeof payload.orchestrator.model !== 'string')
      || !exact(payload.usage, ['totalTokens', 'inputTokens', 'cachedInputTokens', 'uncachedInputTokens', 'outputTokens', 'reasoningTokens'])
      || Object.values(payload.usage).some(value => value !== null && !num(value))) {
      throw Error('Missing or invalid root projection in ' + key);
    }
    checkDisclosure(key, payload, approved);
    const { totalTokens, exclusiveTokens, unallocatedTokens } = payload.reconciliation;
    if (payload.usage.totalTokens !== totalTokens) throw Error('Root usage differs from reconciliation in ' + key);
    if (exclusiveTokens !== null && (!num(totalTokens) || !num(exclusiveTokens) || !num(unallocatedTokens)
      || totalTokens !== exclusiveTokens + unallocatedTokens)) throw Error('Prompt root reconciliation differs for ' + key);
  }
  checkValues(payload, key);
}

function validateProjectionBundle(bundle, disclosures, cutoff) {
  const approvedSlugs = approvedPromptSlugsThrough(cutoff);
  // An optional dataset (the token attribution, present only when a telemetry export is supplied) may be absent.
  const expected = Array.from(contractByPath.keys()).filter(key =>
    (!key.startsWith('prompts/') || approvedSlugs.has(key.split('/')[1])) && (!contractByPath.get(key).optional || bundle.has(key)));
  if (bundle.size !== expected.length || expected.some(key => !bundle.has(key))) throw Error('Snapshot is missing required public data.');
  for (const [key, entry] of bundle) checkPayload(key, entry.payload, disclosures);
  const overview = bundle.get('overview/average-tokens.json').payload;
  const measured = bundle.get('analytics/measured-archive.json').payload;
  const catalogue = bundle.get('analytics/published-prompts.json').payload;
  if (catalogue.approvedPromptCount !== approvedSlugs.size || measured.approvedPublicPromptCount !== approvedSlugs.size
    || catalogue.prompts.length !== approvedSlugs.size
    || new Set(catalogue.prompts.map(row => row.slug)).size !== approvedSlugs.size
    || catalogue.prompts.some(row => !approvedSlugs.has(row.slug) || row.approvedDate > cutoff.slice(0, 10))) {
    throw Error('Published prompt scope differs from the approved cutoff.');
  }
  if (overview.totalTrackedPromptCount !== measured.trackedPromptCount
    || overview.totalMeasuredPromptCount !== measured.reconciledPromptCount) throw Error('Archive totals disagree with Overview.');
  for (const [period, points] of Object.entries(overview.periods)) {
    const allModels = bundle.get('analytics/historical-consumption.json').payload.periods[period].filter(point => point.modelId === 'all');
    if (overview.totalTrackedPromptCount !== points.reduce((n, row) => n + row.trackedPromptCount, 0)
      || overview.totalMeasuredPromptCount !== points.reduce((n, row) => n + row.measuredPromptCount, 0)
      || allModels.length !== points.length || allModels.some((row, index) =>
        row.trackedPromptCount !== points[index].trackedPromptCount || row.tokenSum !== points[index].tokenSum)) {
      throw Error('Historical period scope does not reconcile.');
    }
  }
}

function readApproval(db, file, externalPath) {
  if (!file) return { disclosures: new Map(), approvedModels: [] };
  const value = privateFile(externalPath(file));
  const fields = Object.hasOwn(value, 'approvedModels') ? ['version', 'approvals', 'approvedModels'] : ['version', 'approvals'];
  if (!exact(value, fields) || value.version !== 1 || !Array.isArray(value.approvals)) throw Error('Invalid disclosure policy.');
  const approvedModels = value.approvedModels ?? [];
  if (!Array.isArray(approvedModels) || !approvedModels.every(label => typeof label === 'string' && /^[a-z][a-z0-9.-]{0,55}$/.test(label))) {
    throw Error('Invalid reviewed model label.');
  }
  const disclosures = new Map();
  for (const row of value.approvals) {
    if (!exact(row, ['slug', 'promptId', 'source', 'contentSha256', 'approvalRef'])) throw Error('Unexpected disclosure field.');
    if (!existingPublicSlugs.has(row.slug) || disclosures.has(row.slug) || !hex.test(row.promptId)
      || !hex.test(row.contentSha256) || typeof row.approvalRef !== 'string' || !row.approvalRef.trim()) {
      throw Error('Invalid disclosure approval.');
    }
    const source = externalPath(row.source);
    const stat = fs.lstatSync(source);
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077 || stat.size > 64 * 1024) {
      throw Error('Approved disclosure source must be an owner-only exact text file.');
    }
    const originalFirstRunTextIfApproved = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(source));
    if (hash(originalFirstRunTextIfApproved) !== row.contentSha256) throw Error('Disclosure content digest differs.');
    const current = getPrompt(db, row.promptId);
    if (!['completed', 'failed', 'interrupted'].includes(current?.outcome)) throw Error('Disclosure prompt unavailable or unterminated.');
    const reviewDigest = db.prepare('SELECT sha256 FROM prompt_originals WHERE prompt = ?').get(row.promptId)?.sha256;
    if (reviewDigest !== row.contentSha256) throw Error('Disclosure lacks matching native first-run content evidence.');
    if (!matchesPublishedRoot(row.slug, current)) throw Error('Disclosure prompt does not match the approved public receipt boundary.');
    if (secret.test(originalFirstRunTextIfApproved)) throw Error('Sensitive disclosure rejected.');
    disclosures.set(row.slug, { status: 'approved', originalFirstRunTextIfApproved,
      approvedContentDigestIfApproved: row.contentSha256 });
  }
  return { disclosures, approvedModels };
}

function currentSnapshot(target) {
  const file = path.join(target, 'manifest.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function readAsset(target, entry, key) {
  if (!exact(entry, ['file', 'sha256', 'schemaVersion']) || blobName.exec(entry.file)?.[1] !== entry.sha256
    || entry.schemaVersion !== schemaVersion) {
    throw Error('Invalid public asset reference.');
  }
  const filename = path.join(target, entry.file);
  if (!fs.lstatSync(filename).isFile()) throw Error('Public dataset must be a regular file.');
  const bytes = fs.readFileSync(filename);
  if (hash(bytes) !== entry.sha256) throw Error('Public asset checksum mismatch.');
  const value = JSON.parse(bytes);
  if (!exact(value, envelopeFields) || value.schemaVersion !== schemaVersion || value.logicalPath !== key
    || !utc(value.cutoffUtc) || value.generatedAtUtc !== value.cutoffUtc
    || value.scope !== (key.startsWith('overview/original-evolution-')
      ? 'Original Evolution delivery root prompt cohort' : key)
    || value.units !== 'tokens, prompts and invocations' || value.method !== 'Approved deterministic aggregate'
    || value.snapshotId !== hash(encode(stableEnvelope(value)))) throw Error('Invalid public dataset envelope.');
  checkCoverage(value.coverage);
  return value;
}

function verifyManifest(target, manifest, approved, retained = false) {
  const contract = registry.datasets.find(entry => entry.id === 'manifest');
  if (!exact(manifest, contract.requiredPayloadFields) || manifest.schemaVersion !== schemaVersion
    || !utc(manifest.cutoffUtc) || manifest.generatedAtUtc !== manifest.cutoffUtc
    || manifest.snapshotId !== hash(encode({ cutoff: manifest.cutoffUtc, datasets: manifest.datasets }))) {
    throw Error('Invalid manifest identity, time or version.');
  }
  const bundle = new Map(Object.entries(manifest.datasets).map(([key, entry]) => {
    const value = readAsset(target, entry, key);
    if (value.cutoffUtc > manifest.cutoffUtc) throw Error('Dataset cutoff is after the release.');
    return [key, value];
  }));
  if (retained) {
    // Retained releases are immutable: verify identity, checksums, privacy and current consent,
    // not completeness against an inventory or receipt set that may have changed since.
    for (const [key, value] of bundle) checkPayload(key, value.payload, approved, templateContract(key));
  } else validateProjectionBundle(bundle, approved, manifest.cutoffUtc);
  return { files: bundle.size + 1, cutoffUtc: manifest.cutoffUtc, snapshotId: manifest.snapshotId };
}

export function verifyAnalyticsSnapshot(target, approved = new Map()) {
  return verifyManifest(target, currentSnapshot(target), approved);
}

export function verifyAnalyticsDelivery(target, approved = new Map()) {
  const current = currentSnapshot(target);
  const result = verifyManifest(target, current, approved);
  const expectedFiles = new Set(['manifest.json']);
  const recordAssets = manifest => {
    for (const { file } of Object.values(manifest.datasets)) expectedFiles.add(file);
  };
  recordAssets(current);
  const releases = path.join(target, 'releases');
  if (fs.existsSync(releases)) for (const file of fs.readdirSync(releases)) {
    if (!/^[a-f0-9]{64}\.json$/.test(file)) throw Error('Unexpected retained analytics release file.');
    const filepath = path.join(releases, file);
    if (!fs.lstatSync(filepath).isFile()) throw Error('Retained analytics manifest must be regular.');
    const manifest = JSON.parse(fs.readFileSync(filepath, 'utf8'));
    if (file !== manifest.snapshotId + '.json') throw Error('Retained manifest reference differs.');
    verifyManifest(target, manifest, approved, true);
    expectedFiles.add('releases/' + file);
    recordAssets(manifest);
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true, recursive: true })) {
    if (entry.isDirectory() && ['assets', 'releases'].includes(entry.name)) continue;
    const key = path.relative(target, path.join(entry.parentPath, entry.name));
    if (!entry.isFile() || !expectedFiles.has(key)) throw Error('Unexpected file in public analytics delivery: ' + key);
  }
  return result;
}

function writeBlob(directory, file, bytes, sha256) {
  const target = path.join(directory, file);
  const stage = path.join(path.dirname(target), '.asset-' + randomUUID());
  try {
    fs.writeFileSync(stage, bytes, { mode: 0o600, flag: 'wx' });
    try { fs.linkSync(stage, target); }
    catch (error) {
      if (error.code !== 'EEXIST' || !fs.lstatSync(target).isFile()) throw error;
      const existing = fs.readFileSync(target);
      if (existing.equals(Buffer.from(bytes))) return;
      if (hash(existing) === sha256) throw Error('Public asset content-address collision.');
      fs.renameSync(stage, target);
    }
  } finally {
    fs.rmSync(stage, { force: true });
  }
}

export function publishAnalyticsBundle(target, cutoff, bundle, context, disclosures = new Map()) {
  if (!utc(cutoff)) throw Error('Use a fixed UTC cutoff timestamp.');
  validateProjectionBundle(bundle, disclosures, cutoff);
  privateDirectory(target);
  privateDirectory(path.join(target, 'assets'));
  privateDirectory(path.join(target, 'releases'));
  const previous = currentSnapshot(target);
  if (previous?.cutoffUtc > cutoff) throw Error('Public snapshot cutoff would move backwards.');
  const datasets = {};
  for (const [key, item] of Array.from(bundle).sort(([a], [b]) => a.localeCompare(b))) {
    const stable = { logicalPath: key, scope: item.scope ?? key, units: item.units ?? 'tokens, prompts and invocations',
      method: item.method ?? 'Approved deterministic aggregate', coverage: item.coverage ?? item.payload.coverage ?? context,
      payload: item.payload };
    checkCoverage(stable.coverage);
    const snapshotId = hash(encode(stable));
    const oldEntry = previous?.datasets?.[key];
    if (oldEntry) {
      try {
        if (readAsset(target, oldEntry, key).snapshotId === snapshotId) {
          datasets[key] = oldEntry;
          continue;
        }
      } catch {
        // Rebuild an absent asset from the validated source bundle.
      }
    }
    const bytes = encode({ schemaVersion, snapshotId, cutoffUtc: cutoff, generatedAtUtc: cutoff, ...stable });
    const sha256 = hash(bytes);
    const file = 'assets/' + sha256 + '.json';
    writeBlob(target, file, bytes, sha256);
    datasets[key] = { file, sha256, schemaVersion };
  }
  const snapshotId = hash(encode({ cutoff, datasets }));
  const manifest = { schemaVersion, snapshotId, cutoffUtc: cutoff, generatedAtUtc: cutoff, datasets };
  const result = verifyManifest(target, manifest, disclosures);
  const release = encode(manifest);
  writeBlob(target, 'releases/' + snapshotId + '.json', release, hash(release));
  if (previous?.snapshotId !== snapshotId) atomicWrite(path.join(target, 'manifest.json'), manifest, true);
  return result;
}

export function publishAnalytics(db, target, cutoffInput, approvalFile, externalPath, telemetryExport = null) {
  if (!utc(cutoffInput)) throw Error('Use a fixed UTC cutoff timestamp.');
  const cutoff = cutoffInput;
  privateDirectory(path.dirname(target));
  const lock = target + '.publish-lock';
  try { fs.mkdirSync(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw Error('Another publication holds ' + lock + '. Remove it only after confirming no publish is running.');
  }
  let transaction = false;
  try {
    db.exec('BEGIN');
    transaction = true;
    const { disclosures, approvedModels } = readApproval(db, approvalFile, externalPath);
    const telemetry = telemetryExport ? readTelemetryExport(externalPath(telemetryExport)) : null;
    const schema = db.prepare('PRAGMA user_version').get().user_version;
    const revision = schema >= 2 ? db.prepare('SELECT coalesce(max(revision), 0) AS revision FROM ledger_changes').get().revision : null;
    const contentRevision = hash(structuralSources.map(file => hash(fs.readFileSync(new URL(file, root)))).join(''));
    const stateFile = target + '.state.json';
    const source = db.prepare('PRAGMA database_list').all().find(row => row.name === 'main').file;
    const location = fs.statSync(source);
    const sourceRef = { cutoff, revision, contentRevision, device: location.dev, inode: location.ino,
      created: location.birthtimeMs, approvedModels, telemetry: telemetry?.digest ?? null,
      approvals: Array.from(disclosures, ([slug, value]) => [slug, value.approvedContentDigestIfApproved]) };
    if (revision !== null && fs.existsSync(stateFile)
      && encode(privateFile(stateFile).sourceRef) === encode(sourceRef)) {
      try { return verifyAnalyticsSnapshot(target, disclosures); }
      catch { /* Recover a failed public asset from the selected source. */ }
    }
    const { output, coverage } = publicationRows(db, cutoff, disclosures, approvedModels, telemetry);
    const result = publishAnalyticsBundle(target, cutoff, output, coverage, disclosures);
    atomicWrite(stateFile, { sourceRef }, true);
    return result;
  } finally {
    try { if (transaction) db.exec('COMMIT'); }
    finally { fs.rmdirSync(lock); }
  }
}

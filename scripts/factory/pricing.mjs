import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { atomicWrite, privateDirectory, privateFile } from './execution-store.mjs';

const utc = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const label = (value) => typeof value === 'string' && /^[\w.:-]{1,120}$/.test(value);
const rate = (value) => Number.isFinite(value) && value >= 0;
const scope = (value) => JSON.stringify([value.provider, value.served_model, value.tier]);

// Cache writes are a separate, separately priced input dimension (Anthropic prices 5-minute and 1-hour
// writes differently). A card that omits a write rate cannot price a request that wrote to the cache.
const optionalRates = ['cache_write_input', 'cache_write_1h_input'];
const levelRates = ['uncached_input', 'cached_input', 'output', ...optionalRates];

// Some models price a request by its prompt length (all input: uncached, cache reads and cache writes). A card can
// carry one higher level, used for every token class of a request whose prompt is over above_input_tokens.
function verifyLevel(level) {
  if (level === undefined) return {};
  if (!level || typeof level !== 'object' || !Number.isSafeInteger(level.above_input_tokens) || level.above_input_tokens <= 0
    || !['uncached_input', 'cached_input', 'output'].every((name) => rate(level[name]))
    || optionalRates.some((name) => level[name] !== undefined && !rate(level[name]))
    || Object.keys(level).some((name) => name !== 'above_input_tokens' && !levelRates.includes(name))) {
    throw Error('Invalid historical pricing card.');
  }
  return { long_context: Object.fromEntries(['above_input_tokens', ...levelRates].filter((name) => level[name] !== undefined)
    .map((name) => [name, level[name]])) };
}

function verifyCard(card) {
  const { provider, served_model, tier, effective_at, observed_at, currency, unit,
    uncached_input, cached_input, output, multiplier, source_url, synthetic } = card;
  if (![provider, served_model, tier].every(label) || !utc(effective_at) || !utc(observed_at)
    || !/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(unit) || unit <= 0
    || ![uncached_input, cached_input, output, multiplier].every(rate) || multiplier <= 0
    || optionalRates.some((name) => card[name] !== undefined && !rate(card[name]))
    || typeof synthetic !== 'boolean' || new URL(source_url).protocol !== 'https:') {
    throw Error('Invalid historical pricing card.');
  }
  const optional = Object.fromEntries(optionalRates.filter((name) => card[name] !== undefined).map((name) => [name, card[name]]));
  return { provider, served_model, tier, effective_at, observed_at, currency, unit,
    uncached_input, cached_input, output, ...optional, ...verifyLevel(card.long_context), multiplier, source_url, synthetic };
}

function cardIdentity(card) {
  return createHash('sha256').update(JSON.stringify(card)).digest('hex');
}

export function registerRateCard(store, input) {
  const card = verifyCard(input);
  privateDirectory(store);
  const directory = path.join(store, 'pricing');
  privateDirectory(directory);
  const id = cardIdentity(card);
  const file = path.join(directory, card.observed_at + '-' + id + '.json');
  try { atomicWrite(file, card, false); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (cardIdentity(verifyCard(privateFile(file))) !== id) throw Error('Immutable pricing card changed.');
  }
  return file;
}

export function loadRateCards(store) {
  const directory = path.join(store, 'pricing');
  if (!fs.existsSync(directory)) return [];
  if (!fs.lstatSync(directory).isDirectory()) throw Error('Pricing directory must be regular.');
  return fs.readdirSync(directory).filter((name) => name.endsWith('.json')).map((name) => {
    const card = verifyCard(privateFile(path.join(directory, name)));
    const id = cardIdentity(card);
    if (name !== card.observed_at + '-' + id + '.json') throw Error('Immutable pricing card changed.');
    return { ...card, id };
  });
}

export function estimateRequest(request, cards, { synthetic = false } = {}) {
  if (![request.provider, request.served_model, request.tier].every(label) || !utc(request.observed_at)) return null;
  const candidates = cards.filter((card) => card.synthetic === synthetic && scope(card) === scope(request)
    && card.effective_at <= request.observed_at).sort((left, right) => right.effective_at.localeCompare(left.effective_at));
  const found = candidates[0];
  if (!found || candidates.some((other) => other.id !== found.id && other.effective_at === found.effective_at)) return null;
  const { uncached_input_tokens: uncached, cached_input_tokens: cached, output_tokens: output } = request.usage;
  if (![uncached, cached, output].every((value) => Number.isSafeInteger(value) && value >= 0)) return null;
  const written = request.usage.cache_write_input_tokens ?? 0;
  const longWrites = request.cache_write_1h_input_tokens ?? 0;
  if (![written, longWrites].every((value) => Number.isSafeInteger(value) && value >= 0) || longWrites > written) return null;
  const long = found.long_context && uncached + cached + written > found.long_context.above_input_tokens;
  const card = long ? { ...found, ...Object.fromEntries(levelRates.map((name) => [name, found.long_context[name]])) } : found;
  if ((written - longWrites > 0 && card.cache_write_input === undefined)
    || (longWrites > 0 && card.cache_write_1h_input === undefined)) return null;
  const writes = (written - longWrites) * (card.cache_write_input ?? 0) + longWrites * (card.cache_write_1h_input ?? 0);
  const amount = (uncached * card.uncached_input + cached * card.cached_input + writes + output * card.output)
    * card.multiplier / card.unit;
  return Number.isFinite(amount) ? { amount, currency: card.currency, price_ref: found.id, basis: 'api_equivalent',
    ...(long && { level: 'long_context' }) } : null;
}

// Register the tracked rate cards (rate-cards.json) into the private store. Cards are immutable: an unchanged card
// is a no-op and a changed one under the same name fails. Prints counts only.
export function registerTrackedCards(store, file = fileURLToPath(new URL('./rate-cards.json', import.meta.url))) {
  const { cards } = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(cards)) throw Error('Rate card file must list cards.');
  return cards.map((card) => path.basename(registerRateCard(store, card)));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url && process.argv[2] === 'register') {
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const files = registerTrackedCards(store, process.argv[3]);
  console.log(`Registered ${files.length} rate cards; ${loadRateCards(store).length} in the store.`);
}

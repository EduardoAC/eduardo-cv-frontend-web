import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { atomicWrite, privateDirectory, privateFile } from './execution-store.mjs';

const utc = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const label = (value) => typeof value === 'string' && /^[\w.:-]{1,120}$/.test(value);
const rate = (value) => Number.isFinite(value) && value >= 0;
const scope = (value) => JSON.stringify([value.provider, value.served_model, value.tier]);

function verifyCard(card) {
  const { provider, served_model, tier, effective_at, observed_at, currency, unit,
    uncached_input, cached_input, output, multiplier, source_url, synthetic } = card;
  if (![provider, served_model, tier].every(label) || !utc(effective_at) || !utc(observed_at)
    || !/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(unit) || unit <= 0
    || ![uncached_input, cached_input, output, multiplier].every(rate) || multiplier <= 0
    || typeof synthetic !== 'boolean' || new URL(source_url).protocol !== 'https:') {
    throw Error('Invalid historical pricing card.');
  }
  return { provider, served_model, tier, effective_at, observed_at, currency, unit,
    uncached_input, cached_input, output, multiplier, source_url, synthetic };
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
  const card = candidates[0];
  if (!card || candidates.some((other) => other.id !== card.id && other.effective_at === card.effective_at)) return null;
  const { uncached_input_tokens: uncached, cached_input_tokens: cached, output_tokens: output } = request.usage;
  if (![uncached, cached, output].every((value) => Number.isSafeInteger(value) && value >= 0)) return null;
  const amount = (uncached * card.uncached_input + cached * card.cached_input + output * card.output)
    * card.multiplier / card.unit;
  return Number.isFinite(amount) ? { amount, currency: card.currency, price_ref: card.id, basis: 'api_equivalent' } : null;
}

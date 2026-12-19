'use client';

import { useEffect, useState } from 'react';
import registry from '@/schemas/factory-analytics-registry.json';

export type JsonRow = Record<string, unknown>;
type DatasetState =
  | { status: 'loading' | 'unavailable' }
  | { status: 'ready'; payload: JsonRow; coverage: JsonRow; metadata: JsonRow };

const namespace = '/factory-analytics/';
const assetPattern = /^assets\/([a-f0-9]{64})\.json$/;
const requests = new Map<string, Promise<DatasetState>>();
let manifestRequest: Promise<JsonRow> | undefined;

export function asRow(value: unknown): JsonRow {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonRow : {};
}

export function rows(value: unknown): JsonRow[] {
  return Array.isArray(value) ? value.filter(item => Object.keys(asRow(item)).length > 0).map(asRow) : [];
}

export function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function text(value: unknown, fallback = 'Unavailable'): string {
  return typeof value === 'string' ? value : fallback;
}

export function publicSlug(value: unknown): string | null {
  return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : null;
}

async function requestJson(path: string): Promise<JsonRow> {
  const response = await fetch(namespace + path, path === 'manifest.json' ? { cache: 'no-cache' } : undefined);
  if (!response.ok) throw Error('Public analytics dataset unavailable.');
  return asRow(await response.json());
}

function manifest() {
  manifestRequest ??= requestJson('manifest.json').then(document => {
    if (document.schemaVersion !== registry.registryVersion || !Object.keys(asRow(document.datasets)).length) {
      throw Error('Unsupported public analytics manifest.');
    }
    return asRow(document.datasets);
  });
  return manifestRequest;
}

function definition(key: string) {
  const segments = key.split('/');
  return registry.datasets.find(({ file }) => {
    const template = file.split('/');
    return template.length === segments.length && template.every((part, index) =>
      part.startsWith('<') ? publicSlug(segments[index]) !== null : part === segments[index]);
  });
}

async function dataset(key: string): Promise<DatasetState> {
  const contract = definition(key);
  const entry = asRow((await manifest())[key]);
  const file = text(entry.file, '');
  if (!contract || entry.schemaVersion !== registry.registryVersion || assetPattern.exec(file)?.[1] !== entry.sha256
    || !assetPattern.test(file)) {
    return { status: 'unavailable' };
  }
  const document = await requestJson(file);
  const payload = asRow(document.payload);
  if (document.schemaVersion !== entry.schemaVersion || document.logicalPath !== key
    || !registry.sharedEnvelope.required.every(field => Object.prototype.hasOwnProperty.call(document, field))
    || !contract.requiredPayloadFields.every(field => Object.prototype.hasOwnProperty.call(payload, field))) return { status: 'unavailable' };
  return { status: 'ready', payload, coverage: asRow(document.coverage), metadata: document };
}

export function useAnalyticsDataset(key: string): DatasetState {
  const [value, setValue] = useState<{ key: string; result: DatasetState }>();
  useEffect(() => {
    let active = true;
    let request = requests.get(key);
    if (!request) {
      request = dataset(key).catch(() => ({ status: 'unavailable' }));
      requests.set(key, request);
    }
    void request.then(result => { if (active) setValue({ key, result }); });
    return () => { active = false; };
  }, [key]);
  return value?.key === key ? value.result : { status: 'loading' };
}

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { executions, feature } from './evolution';
import type { PublicExecution } from '@/scripts/factory/prompt-breakdown.mjs';

// Prebuild validates each publication receipt. This directory contains only reviewed public data.
const directory = path.join(process.cwd(), 'content/factory/prompt-receipts');
const receipts = readdirSync(directory).filter((name) => name.endsWith('.json')).sort()
  .map((name) => JSON.parse(readFileSync(path.join(directory, name), 'utf8')) as PublicExecution);

export const promptExecutions: PublicExecution[] = [...executions, ...receipts];
export const promptSummaries = (feature.delivery?.details?.prompts ?? [])
  .filter(({ cutoff }) => !promptExecutions.some((execution) => execution.cutoff === cutoff))
  .map((prompt) => ({ ...prompt, id: 'factory-evolution-' + prompt.id }));

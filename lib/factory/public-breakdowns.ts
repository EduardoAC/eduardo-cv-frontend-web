import { promptExecutions } from './prompt-records';
import { fromPublishedExecution } from '@/scripts/factory/execution-breakdown.mjs';
import { readApprovedBreakdowns } from '@/scripts/factory/execution-breakdown-schema.mjs';

const approved = readApprovedBreakdowns(promptExecutions);
export const publicBreakdowns = new Map(promptExecutions.map((execution) =>
  [execution.id, approved.get(execution.id) ?? fromPublishedExecution(execution)]));

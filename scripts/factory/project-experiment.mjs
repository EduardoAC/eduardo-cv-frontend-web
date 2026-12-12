// Project a private closeout receipt into allowlisted experiment windows.
import { pathToFileURL } from 'node:url';
import { externalPath } from '../factory-telemetry.mjs';
import { privateFile } from './execution-store.mjs';

export function projectExperiment(receipt) {
  const { runs, outcomes } = receipt.bundle;
  if (outcomes.length !== 1 || outcomes[0].public !== false) throw Error('Expected one private closeout outcome.');
  const outcome = outcomes[0];
  const prefix = outcome.task_id + ':';
  return {
    id: outcome.task_id,
    date: outcome.date,
    label: outcome.label,
    task_class: outcome.task_class,
    status: outcome.accepted ? 'accepted' : 'incomplete',
    windows: runs.filter((run) => run.ended_at !== null).map((run) => {
      if (!run.agent_id.startsWith(prefix) || run.experiment_id !== outcome.task_id) {
        throw Error('Run is outside the registered experiment.');
      }
      return {
        stream: run.agent_id.slice(prefix.length),
        phase: run.phase,
        model: run.model === 'Unavailable' ? null : run.model,
        effort: run.reasoning_effort,
        after: run.started_at,
        through: run.ended_at,
        coverage: run.coverage,
        outcome: run.outcome,
        attempt: run.attempt,
        input: run.input_tokens,
        cached: run.cached_input_tokens,
        output: run.output_tokens,
        reasoning: run.reasoning_tokens,
        total: run.total_tokens,
        tools: run.tool_calls,
        responses: outcome.observation.context[run.run_id]?.responses ?? null,
      };
    }),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.length !== 3) throw Error('Expected a private closeout receipt path.');
  const receipt = privateFile(externalPath(process.argv[2]));
  process.stdout.write(JSON.stringify(projectExperiment(receipt), null, 2) + '\n');
}

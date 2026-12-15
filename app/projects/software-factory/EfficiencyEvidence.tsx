import Link from 'next/link';
import published from '@/content/factory/telemetry-v1.0.0.json';
import { caseStudyPath, feature, formatAmount } from '@/lib/factory/evolution';
import { EditorialProse } from './FactoryEditorial';
import styles from './SoftwareFactoryPage.module.scss';

type Comparison = {
  task_class: string;
  candidate: string;
  sample_size: number;
  verdict: string;
  tokens_per_accepted_task: number | null;
  cached_input_per_accepted_task?: number | null;
  uncached_input_per_accepted_task?: number | null;
  elapsed_seconds: number | null;
  retries: number | null;
  actual_cost_per_accepted_task: number | null;
  estimated_cost_per_accepted_task: number | null;
  cost_currency: string | null;
};

const comparisons: readonly Comparison[] = published.comparisons;
const eligible = comparisons.filter((row) => ['eligible', 'non-dominated'].includes(row.verdict)
  && row.cached_input_per_accepted_task !== undefined && row.tokens_per_accepted_task !== null);

function billed(value: number | null, currency: string | null) {
  return value !== null && currency ? formatAmount(value) + ' ' + currency : 'Unavailable';
}

export default function EfficiencyEvidence() {
  const usage = feature.setupUsage;
  const delivery = feature.delivery;
  const breakEven: number | null = published.learning_roi.break_even_accepted_tasks;

  return <EditorialProse>
    <h2 id="efficiency">Self-improvement efficiency</h2>
    <p><a href="#engineering-changes">Browse engineering changes</a></p>
    <p>The original Evolution setup consumed {formatAmount(usage.total_tokens)} reconciled tokens across{' '}
      {feature.setupRoots === 3 ? 'three' : formatAmount(feature.setupRoots)} prompts. This is shared preflight investment, not the cost of any individual improvement.</p>
    {eligible.length === 0 && <p>Savings and break-even have not been established. I need comparable accepted outcomes before making an efficiency claim.{' '}
      <Link href={caseStudyPath}>Read the measured feature case study</Link>.</p>}
    <p>The preflight cut off at <time dateTime={feature.setupThrough}>{feature.setupThrough.slice(0, 10)} UTC</time>.</p>
    <ul>
      <li>{formatAmount(usage.cached_input_tokens)} cached and {formatAmount(usage.input_tokens - usage.cached_input_tokens)} uncached input tokens</li>
      <li>{formatAmount(usage.output_tokens)} output tokens, including {formatAmount(usage.reasoning_output_tokens)} reasoning tokens</li>
    </ul>
    {delivery?.details && <p>The original delivery passed {delivery.details.quality.hardGates.length} hard gates and
      scored {formatAmount(delivery.details.quality.score)}/100 in independent review. Its reviewer windows remain separate
      because overlap is unresolved. The published record has gaps in reviewer, retry and failure accounting.</p>}
    {eligible.length > 0 ? <>
      <h3>Measured comparisons</h3>
      {eligible.map((row, index) => <div key={row.task_class + ':' + index}>
        <p><strong>{row.task_class}</strong> · {row.candidate} · {row.sample_size} matched accepted tasks</p>
        <dl>
          <dt>Tokens per accepted task</dt><dd>{formatAmount(row.tokens_per_accepted_task)}</dd>
          <dt>Cached input per accepted task</dt><dd>{formatAmount(row.cached_input_per_accepted_task ?? null)}</dd>
          <dt>Uncached input per accepted task</dt><dd>{formatAmount(row.uncached_input_per_accepted_task ?? null)}</dd>
          <dt>Mean elapsed seconds per accepted task</dt><dd>{formatAmount(row.elapsed_seconds)}</dd>
          <dt>Recorded retries in this sample</dt><dd>{formatAmount(row.retries)}</dd>
          <dt>Actual billed cost per accepted task</dt><dd>{billed(row.actual_cost_per_accepted_task, row.cost_currency)}</dd>
          <dt>Rate estimate per accepted task</dt><dd>{billed(row.estimated_cost_per_accepted_task, row.cost_currency)}</dd>
        </dl>
      </div>)}
      {breakEven !== null && <p>The linked investment would break even after {formatAmount(breakEven)} accepted tasks
        if the observed token difference recurs.</p>}
      <p><Link href={caseStudyPath}>Read the measured feature case study</Link>.</p>
    </> : <p>Comparable usage per accepted task remains unavailable. The public evidence has no matched cohort with
      the same quality requirements and complete accounting.</p>}
    <p>Actual bills and rate estimates for the historical investment are unavailable.</p>
    <details className={styles.window}>
      <summary>How I assess comparable work</summary>
      <p>I match the same workload against an explicit reference and versioned acceptance gates. I record the
        provider, model, reasoning effort, runtime, tools and cache conditions for each run. Changing the model or
        effort is part of the tested configuration.</p>
      <p>I include failed attempts, retries and reviewers in the same task boundary. I compare consumption per
        accepted task only after independent checks establish equivalent quality. Break-even divides the linked
        investment by the observed positive difference per accepted task, using the same unit.</p>
    </details>
  </EditorialProse>;
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { analyticsPath, caseStudyPath, entities, entityPath, executionJsonPath, executionPath, executionTitle, formatAmount,
  observations } from '@/lib/factory/evolution';
import { promptExecutions } from '@/lib/factory/prompt-records';
import { readApprovedBreakdowns } from '@/scripts/factory/execution-breakdown-schema.mjs';
import { fromPublishedExecution } from '@/scripts/factory/execution-breakdown.mjs';
import ExecutionBreakdown from '../../ExecutionBreakdown';
import { publicPromptReport } from '@/scripts/factory/prompt-breakdown.mjs';
import { EditorialProse, EditorialRecord, EvidenceSection } from '../../FactoryEditorial';
import { factoryMetadata } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';
import editorialStyles from '../../FactoryEditorial.module.scss';

const promptBreakdowns = readApprovedBreakdowns(promptExecutions);

const receiptLeads: Partial<Record<string, string>> = {
  'seo-migration-launch': 'This prompt opened the Speaking search-intent migration. The record covers its launch window.',
  'seo-migration-continuation': 'This prompt resumed work on the Speaking search-intent migration. The record covers this continuation window.',
  'seo-branch-verification': 'This prompt checked the branch and pull request for the Speaking search-intent migration.',
  'factory-per-prompt-telemetry-implementation': 'This prompt implemented per-prompt telemetry for the Software Factory.',
};

const kinds = { agent: 'agents', skill: 'skills', tool: 'tools' } as const;
const rowLabels = { prompt: 'Owner prompt', agent: 'Observed delegate', skill: 'Skill',
  tool: 'Tool activity', direct: 'Direct model requests', shared: 'Shared / unattributed' } as const;

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return [...promptExecutions, ...observations].map(({ id }) => ({ slug: id }));
}

async function getExecution({ params }: Props) {
  const { slug } = await params;
  const execution = promptExecutions.find((record) => record.id === slug);
  const window = observations.find((record) => record.id === slug);
  if (execution) return { execution, window, slug, title: executionTitle(execution) };
  if (window) return { execution, window, slug, title: window.label };
  notFound();
}
export async function generateMetadata(props: Props) {
  const { title, slug } = await getExecution(props);
  return factoryMetadata(title, 'Inspect the accounting boundary, measured consumption and coverage for this observation.', executionPath(slug));
}

export default async function ExecutionPage(props: Props) {
  const { execution, window, slug, title } = await getExecution(props);
  const root = execution?.streams.find((stream) => stream.parent === null);
  const report = execution && publicPromptReport(execution);
  const breakdown = execution ? promptBreakdowns.get(execution.id) ?? fromPublishedExecution(execution) : null;
  const rows = breakdown?.nodes.map((node) => {
    const group = node.kind === 'agent' || node.kind === 'skill' || node.kind === 'tool' ? kinds[node.kind] : null;
    const capability = entities.find(({ kind, slug }) => kind === group && slug === node.capability);
    const unknownLegacy = breakdown.mode === 'legacy' && node.kind === 'shared';
    return { ...node, label: capability?.label ?? (unknownLegacy ? 'Unallocated requests' : rowLabels[node.kind]),
      link: capability ? entityPath(capability.kind, capability.slug) : null };
  }) ?? [];
  const usage = root?.exclusive;
  const input = execution ? usage?.input_tokens : window?.input;
  const cached = execution ? usage?.cached_input_tokens : window?.cached;
  const uncached = execution ? (input != null && cached != null ? input - cached : null) : window?.uncached;
  const total = execution ? usage?.total_tokens : window?.total;
  const rootShellCount = root?.tools.filter((tool) => tool.slug === 'shell').length ?? 0;
  const fields = [
    ['Input', input],
    ['Cached input', cached],
    ['Uncached input', uncached],
    ['Output', execution ? usage?.output_tokens : window?.output],
    ['Reasoning output', execution ? usage?.reasoning_output_tokens : window?.reasoning],
    ['Total tokens', total],
  ] as const;
  const lead = window?.boundary ?? (execution?.label === undefined
    ? 'An ordinary prompt in the regular checkout, automatically saved and reconciled against the native response counters.'
    : receiptLeads[slug] ?? `This record gives the native cutoff and observed activity for ${title}.`);

  return <EditorialRecord section="analytics" title={title} lead={lead}>
    <dl className={editorialStyles.evidenceMetrics}>
      <div><dt>{execution ? 'Tokens in the published root scope' : 'Tokens in the published window'}</dt>
        <dd>{formatAmount(total ?? null)}</dd></div>
      {execution && <div><dt>Unique observed model requests</dt><dd>{execution.charges.length}</dd></div>}
      {rootShellCount > 0 && <div><dt>Observed shell invocations in the root record</dt><dd>{rootShellCount}</dd></div>}
    </dl>
    <EvidenceSection id="boundary" title="Scope and coverage">
      <EditorialProse>
        {execution && <p><time dateTime={execution.finished}>{execution.finished.slice(0, 10)}</time>
          {' · '}{execution.outcome} · {execution.charges.length} observed model requests.
          {root?.model && <> Configured model {root.model}{root.effort ? ' · ' + root.effort + ' effort' : ''}.</>}
          {' '}Native cutoff <time dateTime={execution.cutoff}>{execution.cutoff}</time>.</p>}
        {execution && <p>Started <time dateTime={execution.started}>{execution.started}</time>.
          Finished <time dateTime={execution.finished}>{execution.finished}</time>.
          {' '}{usage ? 'Root counters reconciled.' : 'Root counters are unavailable.'}</p>}
        {window && <p><time dateTime={window.date}>{window.date}</time> · {window.role} · {window.model}. {window.qualityEvidence}</p>}
        {!execution && window && <p>Published coverage: {window.coverage.replace(/_/g, ' ')}.</p>}
        <p>{execution ? 'The values below cover the root stream. API-equivalent and billed costs remain unavailable.'
          : 'This published historical window retains its original scope. It is outside the per-execution average.'}</p>
      </EditorialProse>
    </EvidenceSection>
    <EvidenceSection id="consumption" title="Measured consumption">
      <EditorialProse><p>Input includes cached and uncached input. Output includes reasoning where reported.</p></EditorialProse>
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable token composition">
        <table><caption>Token composition</caption>
          <thead><tr><th scope="col">Measure</th><th scope="col">Observed tokens</th></tr></thead>
          <tbody>{fields.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{formatAmount(value ?? null)}</td></tr>)}</tbody>
        </table>
      </div>
    </EvidenceSection>
    <EvidenceSection id="breakdown" title="Execution breakdown">
      <EditorialProse>
        {breakdown ? <>
          <p>An inclusive total already includes the measured activity listed beneath it. Adding those rows again would count the same requests twice. Exclusive usage counts only requests assigned directly to the activity. A scoped allocation assigns measured requests to an activity for analysis and does not represent a separate charge.</p>
          {breakdown.mode === 'legacy' && <p>Each stream subtotal already includes its allocation rows. A verified inclusive total also includes the stream subtotal. Delegate streams remain separate when their inclusion is unverified.</p>}
          <p>Actual billed amount, API-equivalent estimate and subscription allocation are unavailable for this prompt.</p>
        </> : <p>Execution-level attribution is unavailable for this historical window. The published totals above retain their original scope.</p>}
      </EditorialProse>
      {breakdown && <ExecutionBreakdown rows={rows} legacy={breakdown.mode === 'legacy'} rootScope={breakdown.rootScope} />}
    </EvidenceSection>
    {execution && report && <EvidenceSection id="participants" title="Execution streams">
      <EditorialProse>
        <p><a href={executionJsonPath(execution.id)} download>Download prompt telemetry JSON</a></p>
        {execution.streams.some(stream => stream.tools.some(tool => tool.slug === 'shell'))
          && <p><Link href={entityPath('tools', 'shell')}>Shell invocations</Link></p>}
        <p>These records expose agent and tool activity. Prompt-only, skill and tool tokens require verified request-level attribution.</p>
        {!report.executionComplete && <p>Participant inclusion remains unverified for this prompt.</p>}
      </EditorialProse>
      {report.streams.map((stream) => <div key={stream.id} className={styles.comparisonTable} tabIndex={0} role="region"
        aria-label={stream.parent ? 'Delegate attribution' : 'Owner prompt attribution'}>
        <table>
          <caption>{stream.parent ? 'Delegate · ' + stream.id : 'Owner prompt'} allocation and activity</caption>
          <thead><tr><th scope="col">Activity</th><th scope="col">Invocations</th><th scope="col">Duration (ms)</th><th scope="col">Allocated tokens</th></tr></thead>
          <tbody>
            <tr><th scope="row">Prompt-only requests</th><td>Unavailable</td><td>Unavailable</td><td>{formatAmount(stream.promptTokens)}</td></tr>
            {stream.skills.length === 0 && <tr><th scope="row">Skills</th><td>Unavailable</td>
              <td>Unavailable</td><td>Unavailable</td></tr>}
            {stream.skills.map((skill) => <tr key={skill.name}><th scope="row">{skill.name}</th><td>Unavailable</td>
              <td>Unavailable</td><td>{formatAmount(skill.tokens)}</td></tr>)}
            {stream.tools.map((tool) => <tr key={tool.name}><th scope="row">{tool.name}</th><td>{tool.invocations}</td>
              <td>{formatAmount(tool.durationMs)}</td><td>{formatAmount(tool.tokens)}</td></tr>)}
            <tr><th scope="row">Unallocated model requests</th><td>Unavailable</td><td>Unavailable</td><td>{formatAmount(stream.unallocatedTokens)}</td></tr>
          </tbody>
        </table>
      </div>)}
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable request charges">
        <table>
          <caption>Unique observed model requests</caption>
          <thead><tr><th scope="col">Request</th><th scope="col">Stream</th><th scope="col">Input</th>
            <th scope="col">Output</th><th scope="col">Total tokens</th></tr></thead>
          <tbody>{execution.charges.map((charge, index) => <tr key={charge.id}>
            <th scope="row">{index + 1}</th><td>{charge.owner === execution.id ? 'Owner prompt' : 'Delegate'}</td>
            <td>{formatAmount(charge.usage?.input_tokens ?? null)}</td><td>{formatAmount(charge.usage?.output_tokens ?? null)}</td>
            <td>{formatAmount(charge.usage?.total_tokens ?? null)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {execution.label === undefined && <EditorialProse>
        <p><Link href={caseStudyPath}>See how this execution established the feature’s measurement baseline</Link></p>
      </EditorialProse>}
    </EvidenceSection>}
    <EditorialProse><p><Link href={analyticsPath}>Return to factory analytics</Link></p></EditorialProse>
  </EditorialRecord>;
}

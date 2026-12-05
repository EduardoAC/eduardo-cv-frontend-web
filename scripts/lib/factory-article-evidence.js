const evolution = require('../../content/factory/evolution-v1.1.0.json');
const { observations } = require('../../content/factory/telemetry-v1.0.0.json');

const root = '/projects/software-factory';
const format = (value) => value == null ? 'Unavailable' : new Intl.NumberFormat('en-GB').format(value);

const table = (headers, rows) => [
  '| ' + headers.join(' | ') + ' |',
  '| ' + headers.map(() => '---').join(' | ') + ' |',
  ...rows.map((row) => '| ' + row.join(' | ') + ' |'),
].join('\n');

function deliveryMeasurement() {
  const { id, setupRoots, setupUsage, delivery } = evolution.feature;
  const roots = table(['Scope', 'Tokens'], [
    [`Preflight investment (${setupRoots} prompts)`, format(setupUsage.total_tokens)],
    ['Delivery execution', format(delivery.executionTokens)],
    ['Measured root subtotal', format(delivery.rootTokens)],
  ]);
  const reviewers = table(['Reviewer', 'Measured windows', 'Observed tokens'], delivery.reviewers.map((reviewer) => [
    `[${reviewer.role}](${root}/agents/${reviewer.slug})`, reviewer.windows, format(reviewer.tokens),
  ]));
  const { elapsedMs, cpuMs, modelRequests } = delivery.closeout;
  return [
    `Evidence \`${id}\` covers ${delivery.roots} reconciled root prompts through ${delivery.through}.`,
    '### Root usage for the original delivery',
    roots,
    '### Separately measured reviewer streams',
    reviewers,
    'Some reviewer windows had no reconciled counters. Inclusion between root and reviewer streams remains unresolved, so the figures stay separate and the combined unique feature total is unavailable.',
    `The deterministic reconciliation recorded ${format(elapsedMs)} ms elapsed and ${format(cpuMs)} ms CPU time, with ${modelRequests} additional model requests. Monetary expenditure, exclusive skill and tool costs, and verified savings remain unavailable.`,
  ].join('\n\n');
}

const knownObservations = {
  reissued: observations.find(({ id }) => id === 'showcase-initial-stream-2'),
  followup: observations.find(({ id }) => id === 'showcase-follow-up-stream-1'),
};
const observationFields = new Set(['input', 'output', 'responses', 'firstInput', 'peakInput']);
const bindings = new Map([
  ['evolution.beforeAfter', () => table(['Area', 'Before', 'After'], [
    ['Automatic telemetry', 'The previous hook configuration pointed to another worktree.', 'The regular checkout captured and reconciled an ordinary prompt.'],
    ['Public measurement', 'Five selected historical windows with different accounting boundaries.', 'A per-execution denominator and a separate history for those five windows.'],
    ['Navigation', 'One showcase and three learning articles.', 'Linked agent, skill and tool profiles, execution details and improvements.'],
  ])],
  ['evolution.measurement', deliveryMeasurement],
  ['evolution.verificationLink', () => `[Inspect the automatic verification execution](${root}/executions/${evolution.executions[0].id})`],
]);

function resolveFactoryArticleEvidence(content) {
  return content.replace(/\{\{evidence:([^{}]+)\}\}/g, (_, ref) => {
    const binding = bindings.get(ref);
    if (binding) return binding();
    const [observation, field, extra] = ref.split('.');
    if (!extra && Object.hasOwn(knownObservations, observation) && observationFields.has(field)) {
      return format(knownObservations[observation]?.[field]);
    }
    throw new Error(`Unknown Software Factory article evidence reference: ${ref}`);
  });
}

module.exports = { resolveFactoryArticleEvidence };

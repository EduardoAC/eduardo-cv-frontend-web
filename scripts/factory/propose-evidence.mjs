import fs from 'node:fs';
import { externalPath, validPublicProjection } from '../factory-telemetry.mjs';

const read = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const json = (file) => JSON.parse(read(file));
const ledger = '../../docs/software-factory/benchmarks/token-usage.md';

function generate() {
  const history = json('../../docs/software-factory/benchmarks/historical-observations-v1.1.0.json');
  const tracked = json('../../content/factory/telemetry-v1.0.0.json');
  const schema = json('../../schemas/factory-telemetry-public-v1.0.0.schema.json');
  const section = read(ledger).split('## 2026-12-05 · Showcase historical evidence and context maintenance\n')[1]?.split('\n## ')[0];
  const verification = section?.match(/Candidate `([a-f0-9]{7})` added nine historical task observations.*passed the (\d+) telemetry tests, (\d+) factory policy tests.*Native SEO reported zero findings across (\d+) pages\./);
  const later = section?.match(/^\| Primary rollout \|[^|]+\|\s*\d+\s*\|\s*\d+\s*\|\s*([\d,]+)\s*\|\s*([\d,]+)\s*\|/m);
  const earlier = Object.values(history.outcomes.find(({ task_id }) => task_id === 'showcase-initial')?.observation.context ?? {})[0];
  if (!verification || !later || !earlier || tracked.historical_evidence || history.outcomes.some(({ public: visible }) => visible)) {
    throw Error('Expected fixed historical sources and an empty public evidence section.');
  }
  const matchedUsage = new Set(history.runs.filter(({ total_tokens }) => total_tokens !== null).map(({ run_id }) => run_id));
  const roundedThousands = (value) => Math.round(Number(String(value).replaceAll(',', '')) / 1000);
  return validPublicProjection({
    ...tracked,
    historical_evidence: {
      observations: history.outcomes.length,
      measured_observations: history.outcomes.filter(({ run_ids }) => run_ids.some((id) => matchedUsage.has(id))).length,
      passing_tests: Number(verification[2]) + Number(verification[3]),
      html_pages: Number(verification[4]),
      verification_revision: verification[1],
      earlier_first_k: roundedThousands(earlier.first_input),
      later_first_k: roundedThousands(later[1]),
      earlier_peak_k: roundedThousands(earlier.peak_input),
      later_peak_k: Math.round(Number(later[2].replaceAll(',', '')) / 10000) * 10,
    },
  }, schema);
}

const [destination, ...extra] = process.argv.slice(2);
if (!destination || extra.length) throw Error('Usage: npm run factory:propose-evidence -- <external-output.json>');
fs.writeFileSync(externalPath(destination), JSON.stringify(generate(), null, 2) + '\n', { flag: 'wx', mode: 0o600 });

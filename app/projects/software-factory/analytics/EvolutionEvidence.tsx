import Link from 'next/link';
import evidence from '@/content/factory/evolution-evidence-v1.json';
import { EditorialProse } from '../FactoryEditorial';
import layout from './Analytics.module.scss';

const number = new Intl.NumberFormat('en-GB');
const changes = [
  ['selectiveLearning', 'Relevant learning only'],
  ['compactPlan', 'Compact review plan'],
  ['combined', 'Both changes'],
] as const;

export default function EvolutionEvidence() {
  const { historical, context } = evidence;

  return <section className={layout.section} aria-labelledby="evolution-evidence">
    <EditorialProse>
      <h2 id="evolution-evidence">Measuring changes to the Factory</h2>
      <p>I tested two ways to shorten the material passed between Factory steps. The planner can select relevant
        learning for the declared work and send the same review roles and checks in a more compact format.</p>
      <p>Across {context.sampleSize} planning cases, the combined packet was smaller in every case.
        I ran each case once and checked that the review plan kept every field. The figures measure UTF-8 bytes.
        Provider token savings, engineering quality gains and payback still need matched delivery runs.</p>
    </EditorialProse>
    <div>
      <table>
        <caption>Bytes removed from the baseline packet per planning case</caption>
        <thead><tr><th scope="col">Change</th><th scope="col">Median</th><th scope="col">Range</th></tr></thead>
        <tbody>{changes.map(([key, label]) => {
          const { min, median, max } = context.summary[key];
          return <tr key={key}>
            <th scope="row">{label}</th>
            <td>{number.format(median)}</td>
            <td>{number.format(min)}–{number.format(max)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <EditorialProse>
      <p>The historical index reconciled {number.format(historical.terminal)} terminal prompts through
        15 December 2026. {number.format(historical.usageMeasured)} of those prompts had reconciled usage totals.
        The <Link href="#prompt-telemetry">published prompt records</Link> show the evidence available for public inspection.</p>
      <p>Explore the <Link href="/projects/software-factory/improvements">improvement notes</Link> and
        {' '}<Link href="/projects/software-factory/learning">lessons from delivery</Link> for the engineering decisions behind the measurements.</p>
    </EditorialProse>
  </section>;
}

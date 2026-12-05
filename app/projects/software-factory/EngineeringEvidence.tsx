import snapshot from '@/content/factory/telemetry-v1.0.0.json';
import styles from './SoftwareFactoryPage.module.scss';

type Observation = {
  id: string;
  date: string;
  label: string;
  taskClass: string;
  revision: string;
  accepted: boolean | null;
  qualityEvidence: string;
  requiredGates: number | null;
  passedGates: number | null;
  elapsedSeconds: number | null;
  boundary: string;
  role: string;
  model: string | null;
  effort: string | null;
  accountingScope: string;
  coverage: string;
  input: number | null;
  cached: number | null;
  uncached: number | null;
  output: number | null;
  reasoning: number | null;
  total: number | null;
  tools: number | null;
  responses: number | null;
  firstInput: number | null;
  peakInput: number | null;
};

const publicSnapshot: { scope: string; observations?: Observation[] } = snapshot;
const observations = publicSnapshot.observations ?? [];
const contextWindows = observations.filter(({ firstInput, peakInput }) => firstInput !== null && peakInput !== null);
const tokenScale = Math.max(1, ...observations.map(({ total }) => total ?? 0));
const contextScale = Math.max(1, ...contextWindows.map(({ peakInput }) => peakInput ?? 0));
const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const format = (value: number | null) => value === null ? 'Unavailable' : number.format(value);

export default function EngineeringEvidence() {
  if (!observations.length) {
    return <p className={styles.emptyState}>Historical measurements are unavailable in this snapshot.</p>;
  }

  return (
    <>
      <figure className={styles.evidenceFigure}>
        <figcaption>
          <h3>Token composition by observed window</h3>
          <p>Every bar uses the same scale. Select a window below the charts for exact values and accounting boundaries.</p>
        </figcaption>
        <ul className={styles.legend} aria-hidden="true">
          <li><span className={styles.cached} /> Cached input</li>
          <li><span className={styles.uncached} /> Uncached input</li>
          <li><span className={styles.output} /> Output</li>
        </ul>
        <ul className={styles.bars} aria-hidden="true">
          {observations.map(({ id, label, cached, uncached, output, total }) => (
            <li key={id}>
              <span>{label} <small>{format(total)} tokens</small></span>
              <div className={styles.barTrack}>
                {cached !== null && uncached !== null && output !== null && (
                  <>
                    <span className={styles.cached} style={{ width: `${cached / tokenScale * 100}%` }} />
                    <span className={styles.uncached} style={{ width: `${uncached / tokenScale * 100}%` }} />
                    <span className={styles.output} style={{ width: `${output / tokenScale * 100}%` }} />
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </figure>

      {contextWindows.length > 0 && <figure className={styles.evidenceFigure}>
        <figcaption>
          <h3>How much context these prompts processed</h3>
          <p>First and peak input describe individual responses, including cached input. The two prompts covered different work.</p>
        </figcaption>
        <ul className={styles.bars}>
          {contextWindows.map(({ id, label, firstInput, peakInput }) => (
            <li key={id}>
              <strong>{label}</strong>
              <span>First response <small>{format(firstInput)} input tokens</small></span>
              <div className={styles.barTrack} aria-hidden="true">
                <span className={styles.contextBar} style={{ width: `${(firstInput ?? 0) / contextScale * 100}%` }} />
              </div>
              <span>Peak response <small>{format(peakInput)} input tokens</small></span>
              <div className={styles.barTrack} aria-hidden="true">
                <span className={styles.contextBar} style={{ width: `${(peakInput ?? 0) / contextScale * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        {contextWindows.filter(({ peakInput }) => (peakInput ?? 0) > 180_000).map(({ id, label, peakInput }) => (
          <p key={id}>{label} peaked at {format(peakInput)} tokens, above the factory’s highest advisory threshold of 180,000. The cause and any subsequent reduction remain unverified.</p>
        ))}
      </figure>}

      <details className={styles.window}>
        <summary>Exact chart values</summary>
        <div className={styles.comparisonTable} role="region" aria-label="Scrollable chart values" tabIndex={0}>
          <table>
            <caption>Token composition and response input by window</caption>
            <thead>
              <tr>
                <th scope="col">Window</th>
                <th scope="col">Cached input</th>
                <th scope="col">Uncached input</th>
                <th scope="col">Output</th>
                <th scope="col">Measured total</th>
                <th scope="col">First input</th>
                <th scope="col">Peak input</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  <td>{format(row.cached)}</td>
                  <td>{format(row.uncached)}</td>
                  <td>{format(row.output)}</td>
                  <td>{format(row.total)}</td>
                  <td>{format(row.firstInput)}</td>
                  <td>{format(row.peakInput)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <h3>Measurement details</h3>
      <p>Outcome and gate results describe the task. Token counters describe the named stream. These rows have no combined total.</p>
      {observations.map((row) => {
        const average = row.input !== null && row.responses ? row.input / row.responses : null;
        const growth = row.firstInput !== null && row.peakInput !== null ? row.peakInput - row.firstInput : null;
        return (
          <details className={styles.window} key={row.id}>
            <summary>{row.label} <small>{row.date}</small></summary>
            <p>{row.qualityEvidence}</p>
            <p>{row.boundary}</p>
            <dl className={styles.windowMetrics}>
              <div><dt>Task class</dt><dd>{row.taskClass}</dd></div>
              <div><dt>Evidence revision</dt><dd>{row.revision}</dd></div>
              <div><dt>Acceptance recorded</dt><dd>{row.accepted === true ? 'Accepted' : 'Full acceptance unrecorded in this window'}</dd></div>
              <div><dt>Gates passed / required</dt><dd>{row.requiredGates === null ? 'Unavailable' : `${format(row.passedGates)} / ${format(row.requiredGates)}`}</dd></div>
              <div><dt>Role</dt><dd>{row.role}</dd></div>
              <div><dt>Recorded model and effort</dt><dd>{row.model ?? 'Unavailable'} · {row.effort ?? 'unavailable'}</dd></div>
              <div><dt>Counter scope</dt><dd>{row.accountingScope === 'exclusive_segment' ? 'Exclusive segment' : row.accountingScope === 'inclusive_rollup' ? 'Inclusive counter' : 'Unavailable'}</dd></div>
              <div><dt>Window coverage</dt><dd>{row.coverage === 'complete_core' ? 'Core token counters present' : row.coverage === 'partial' ? 'Partial' : 'Unavailable'}</dd></div>
              <div><dt>Total input tokens</dt><dd>{format(row.input)}</dd></div>
              <div><dt>Cached input tokens</dt><dd>{format(row.cached)}</dd></div>
              <div><dt>Uncached input tokens</dt><dd>{format(row.uncached)}</dd></div>
              <div><dt>Output tokens</dt><dd>{format(row.output)}</dd></div>
              <div><dt>Reasoning within output</dt><dd>{format(row.reasoning)}</dd></div>
              <div><dt>Total measured tokens</dt><dd>{format(row.total)}</dd></div>
              <div><dt>Provider responses</dt><dd>{format(row.responses)}</dd></div>
              <div><dt>Average input per response</dt><dd>{format(average)}</dd></div>
              <div><dt>Input growth from first to peak</dt><dd>{format(growth)}</dd></div>
              <div><dt>Tool calls</dt><dd>{format(row.tools)}</dd></div>
              <div><dt>Recorded task elapsed time (seconds)</dt><dd>{format(row.elapsedSeconds)}</dd></div>
            </dl>
          </details>
        );
      })}
    </>
  );
}

import { EditorialProse } from './FactoryEditorial';
import styles from './Overview.module.scss';

const steps = [
  ['Measure', 'Capture the resources consumed.'],
  ['Understand', 'Identify where effort goes.'],
  ['Build', 'Turn evidence into reusable engineering practices.'],
  ['Repeat', 'Verify the next comparable outcome.'],
] as const;

export default function LearningLoop() {
  return <section className={styles.section} aria-labelledby="factory-loop">
    <EditorialProse variant="reading">
      <h2 id="factory-loop">Every delivery informs the next</h2>
      <p>Measure what the work consumes. Understand where effort goes. Build reusable improvements. Repeat with equivalent quality requirements. A lesson becomes an efficiency improvement only when comparable evidence supports it.</p>
    </EditorialProse>
    <ol className={styles.steps}>
      {steps.map(([name, description]) => <li key={name}>
        <h3>{name}</h3>
        <p>{description}</p>
      </li>)}
    </ol>
  </section>;
}

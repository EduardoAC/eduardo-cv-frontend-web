import styles from './Overview.module.scss';

export default function LearningLoop() {
  return <aside className={styles.loop} aria-labelledby="factory-loop">
    <p className={styles.eyebrow}>The learning loop</p>
    <h2 id="factory-loop">Every delivery informs the next</h2>
    <svg viewBox="0 0 420 215" role="img" aria-label="Discover, implement, verify, measure and learn, then reuse in the next delivery">
      <defs>
      <marker id="factory-loop-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
      <path d="M0 0L7 3.5L0 7Z" fill="var(--overview-accent)"/>
      </marker>
      </defs>
      <path className={styles.arrow} markerEnd="url(#factory-loop-arrow)" d="M255 29 Q330 29 339 63"/>
      <path className={styles.arrow} markerEnd="url(#factory-loop-arrow)" d="M363 104 Q365 147 312 172"/>
      <path className={styles.arrow} markerEnd="url(#factory-loop-arrow)" d="M257 188 H164"/>
      <path className={styles.arrow} markerEnd="url(#factory-loop-arrow)" d="M106 172 Q52 149 57 106"/>
      <path className={styles.arrow} markerEnd="url(#factory-loop-arrow)" d="M81 62 Q105 30 164 29"/>
      <rect className={styles.node} x="165" y="8" width="90" height="41" rx="7"/>
      <rect className={styles.node} x="302" y="64" width="109" height="41" rx="7"/>
      <rect className={styles.node} x="258" y="169" width="95" height="38" rx="7"/>
      <rect className={styles.node} x="67" y="169" width="96" height="38" rx="7"/>
      <rect className={styles.node} x="10" y="64" width="96" height="41" rx="7"/>
      <circle cx="210" cy="108" r="45" fill="none" stroke="var(--color-border-subtle)" strokeWidth="1.5" strokeDasharray="3 3"/>
      <text x="210" y="25" textAnchor="middle" fontWeight="650">Discover</text>
      <text className={styles.small} x="210" y="38" textAnchor="middle">Find the problem</text>
      <text x="356" y="81" textAnchor="middle" fontWeight="650">Implement</text>
      <text className={styles.small} x="356" y="94" textAnchor="middle">Agents + skills</text>
      <text x="305" y="184" textAnchor="middle" fontWeight="650">Verify</text>
      <text className={styles.small} x="305" y="197" textAnchor="middle">Quality gates</text>
      <text x="115" y="184" textAnchor="middle" fontWeight="650">Measure</text>
      <text className={styles.small} x="115" y="197" textAnchor="middle">Cost + evidence</text>
      <text x="58" y="81" textAnchor="middle" fontWeight="650">Learn &amp; reuse</text>
      <text className={styles.small} x="58" y="94" textAnchor="middle">Improve skills</text>
      <text x="210" y="101" fontWeight="700" textAnchor="middle">Accepted</text>
      <text x="210" y="116" fontWeight="700" textAnchor="middle">outcomes</text>
      <text x="210" y="132" className={styles.small} textAnchor="middle">Same quality bar</text>
      </svg>
    <p className={styles.loopCaption}>Learning changes the next execution while the quality requirements stay the same.</p>
  </aside>;
}

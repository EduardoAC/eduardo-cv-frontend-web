import type { Metadata } from 'next';
import Link from 'next/link';
import Container from '@/components/layout/Container';
import snapshot from '@/content/factory/telemetry-v1.0.0.json';
import styles from './SoftwareFactoryPage.module.scss';

type TrendPoint = {
  date: string;
  tokens: number | null;
  accepted_tasks: number | null;
  quality: number | null;
  coverage: number | null;
};

type HistoricalEvidence = {
  observations: number;
  measured_observations: number;
  passing_tests: number;
  html_pages: number;
  verification_revision: string;
  earlier_first_k: number;
  later_first_k: number;
  earlier_peak_k: number;
  later_peak_k: number;
};

const telemetry: typeof snapshot & { historical_evidence?: HistoricalEvidence } = snapshot;
const series: { dimension: string; points: TrendPoint[] }[] = snapshot.series;
const comparisons: { task_class: string; candidate: string; sample_size: number; quality_equivalent: boolean; tokens_per_accepted_task: number | null; verdict: string }[] = snapshot.comparisons;
const experiments: { date: string; label: string; task_class: string; status: string; result: string }[] = snapshot.experiments;

function HistoricalMeasurement({ evidence }: { evidence: HistoricalEvidence }) {
  return (
    <div className={styles.readingColumn}>
      <h3 id="historical-measurement">Measuring the engineering process</h3>
      <p>The Software Factory measures more than the code it produces. It records the engineering effort required to achieve an accepted outcome, including implementation, verification, review, corrections and reusable learning.</p>
      <p>Early observations highlight context management as an opportunity for improvement. Subsequent engineering tasks will help establish whether progressive skill loading, compact reviewer handoffs and deterministic verification reduce token consumption while preserving quality.</p>
      <p>The objective is to achieve better engineering outcomes with progressively less repeated effort.</p>
      <p>Historical observations are published with their measurement limitations. Comparable efficiency improvements and financial savings will only be reported when supported by sufficient evidence.</p>
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable historical observations">
        <table>
          <caption>Historical observations</caption>
          <thead><tr><th scope="col">Metric</th><th scope="col">Recorded value</th></tr></thead>
          <tbody>
            <tr><th scope="row">Historical engineering observations</th><td>{evidence.observations}</td></tr>
            <tr><th scope="row">Historical observations with usage measurements</th><td>{evidence.measured_observations}</td></tr>
            <tr><th scope="row">Passing telemetry and factory policy tests</th><td>{evidence.passing_tests}</td></tr>
            <tr><th scope="row">HTML pages inspected by native SEO verification</th><td>{evidence.html_pages}</td></tr>
            <tr><th scope="row">Earlier initial context</th><td>Approximately {evidence.earlier_first_k}k tokens</td></tr>
            <tr><th scope="row">Later initial context</th><td>Approximately {evidence.later_first_k}k tokens</td></tr>
            <tr><th scope="row">Earlier peak context</th><td>Approximately {evidence.earlier_peak_k}k tokens</td></tr>
            <tr><th scope="row">Later peak context</th><td>Approximately {evidence.later_peak_k}k tokens</td></tr>
          </tbody>
        </table>
      </div>
      <p>The test count covers the telemetry and factory policy suites at reviewed revision <code>{evidence.verification_revision}</code>. The HTML count covers that revision’s local export.</p>
      <p>The context values describe per-response input in two different primary-stream windows. They include cached input where recorded. The later peak is rounded to the nearest 10,000 tokens. The windows cover different work and lack full participant accounting, so they support no matched configuration comparison or savings estimate.</p>
    </div>
  );
}

const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const pagePath = '/projects/software-factory';
const pageTitle = 'Building a Learning Software Factory | Eduardo Aparicio Cárdenes';
const pageDescription =
  'How I build an AI-assisted software factory that measures engineering quality, token consumption and reusable learning to improve every accepted outcome.';

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: pagePath },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: `${baseUrl}${pagePath}`,
    type: 'article',
    locale: 'en_GB',
    images: [{ url: '/images/code-projects-done-optimized-1280.webp', width: 1280, height: 853, alt: 'Illustration of software projects and engineering work' }],
  },
  twitter: {
    card: 'summary',
    title: pageTitle,
    description: pageDescription,
    creator: '@eduardoac',
    site: '@eduardoac',
  },
};

const processSteps = ['Discover', 'Implement', 'Verify', 'Learn', 'Reuse'];

function formatMetric(value: number | null, suffix = ''): string {
  return value === null ? 'Unavailable' : `${new Intl.NumberFormat('en-GB').format(value)}${suffix}`;
}

export default function SoftwareFactoryPage() {
  const { measurement } = telemetry;
  const comparable = comparisons.filter((item) => item.quality_equivalent
    && ['eligible', 'non-dominated'].includes(item.verdict) && item.tokens_per_accepted_task !== null);
  const comparableRate = comparable.length === 1 ? formatMetric(comparable[0].tokens_per_accepted_task)
    : comparable.length > 1 ? 'See comparisons' : 'Unavailable';
  const points = series.filter((series) => series.dimension === 'overall')
    .flatMap((series) => series.points).sort((a, b) => a.date.localeCompare(b.date));
  const tokenPoints = points.filter((point) => point.tokens !== null && (point.accepted_tasks ?? 0) > 0);
  const tokenRate = (tokens: number | null, accepted: number | null) =>
    tokens !== null && accepted ? tokens / accepted : null;
  const scale = Math.max(1, ...tokenPoints.map((point) => tokenRate(point.tokens, point.accepted_tasks) ?? 0));
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: 'Building a Software Factory That Learns',
    url: `${baseUrl}${pagePath}`,
    description: pageDescription,
    author: { '@type': 'Person', name: 'Eduardo Aparicio Cárdenes', url: baseUrl },
    inLanguage: 'en-GB',
  };

  return (
    <main className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Container variant="wide" padding="medium">
          <ol>
            <li><Link href="/projects">Projects</Link></li>
            <li aria-current="page">Building a Software Factory That Learns</li>
          </ol>
        </Container>
      </nav>

      <section className={styles.hero} aria-labelledby="factory-title">
        <Container variant="wide" padding="medium">
          <div className={styles.heroPanel}>
            <p className={styles.eyebrow}>Engineering experiment · Ongoing</p>
            <h1 id="factory-title">Building a Software Factory That Learns</h1>
            <p className={styles.lead}>What if every software engineering task made the next one cheaper, faster and more reliable?</p>
            <p className={styles.intro}>
              The Software Factory is my ongoing experiment in building an AI-assisted engineering system that accumulates reusable knowledge through skills, deterministic verification, specialised reviewers and acceptance harnesses. Rather than measuring success by how quickly AI generates code, I measure the quality of accepted outcomes, the cost of achieving them and whether the system improves with every iteration.
            </p>
          </div>
        </Container>
      </section>

      <section className={styles.section} aria-labelledby="why-title">
        <Container variant="wide" padding="medium">
          <div className={styles.readingColumn}>
            <p className={styles.eyebrow}>Why I am doing this</p>
            <h2 id="why-title">Use real work to improve the next delivery</h2>
            <p>
              I use my own website as a real engineering environment. Every improvement is an opportunity to test how the factory discovers problems, implements changes, verifies results and turns what it learns into reusable capabilities.
            </p>
          </div>
        </Container>
      </section>

      <section className={styles.sectionAlt} aria-labelledby="how-title">
        <Container variant="wide" padding="medium">
          <p className={styles.eyebrow}>The working loop</p>
          <h2 id="how-title">How the factory works</h2>
          <ol className={styles.process} aria-label="Discover, implement, verify, learn and reuse">
            {processSteps.map((step, index) => (
              <li key={step}>
                <span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span>
                <span>{step}</span>
                {index < processSteps.length - 1 && <span className={styles.stepArrow} aria-hidden="true">→</span>}
              </li>
            ))}
          </ol>
          <div className={styles.capabilities}>
            <article className={styles.capability}>
              <h3>Reusable skills</h3>
              <p>Tracked guidance carries project decisions and verified methods into later work. A skill association does not mean its individual token use has been measured.</p>
            </article>
            <article className={styles.capability}>
              <h3>Specialised reviewers</h3>
              <p>Independent roles inspect the frozen result against editorial, design, engineering and discovery requirements when those risks apply.</p>
            </article>
            <article className={styles.capability}>
              <h3>Deterministic verification</h3>
              <p>Repository checks validate repeatable details such as links, metadata, schemas and generated output; semantic review remains a separate judgement.</p>
            </article>
            <article className={styles.capability}>
              <h3>Evidence and learning</h3>
              <p>Accepted changes, failed attempts and verified lessons inform future work. The public evidence shows measurements approved for publication.</p>
            </article>
          </div>
        </Container>
      </section>

      <section className={styles.section} aria-labelledby="accuracy-title">
        <Container variant="wide" padding="medium">
          <div className={styles.readingColumn}>
            <p className={styles.eyebrow}>What counts as progress</p>
            <h2 id="accuracy-title">Accuracy comes first</h2>
            <p>The goal is not to minimise tokens at any cost. It is to reduce the total effort required to achieve a comparable, accepted outcome without lowering the quality bar.</p>
          </div>
        </Container>
      </section>

      <section className={styles.sectionAlt} aria-labelledby="experiment-log-title">
        <Container variant="wide" padding="medium">
          <div className={styles.readingColumn}>
            <p className={styles.eyebrow}>Experiment log</p>
            <h2 id="experiment-log-title">Results appear after verification</h2>
            {experiments.length ? (
              <ol className={styles.experimentLog}>
                {experiments.map((experiment, index) => (
                  <li key={`${experiment.date}-${experiment.label}-${index}`}>
                    <time dateTime={experiment.date}>{experiment.date}</time>
                    <strong>{experiment.label}</strong>
                    <span>{experiment.task_class} · {experiment.status}</span>
                    <p>{experiment.result}</p>
                  </li>
                ))}
              </ol>
            ) : <p className={styles.emptyState}>No completed experiment is published in the current projection. Work in progress is not presented as an accepted outcome.</p>}
          </div>
        </Container>
      </section>

      <section className={styles.sectionAlt} aria-labelledby="evidence-title">
        <Container variant="wide" padding="medium">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Measured outcomes</p>
            <h2 id="evidence-title">Evidence before efficiency claims</h2>
            <p>I track the full cost of an engineering outcome, including implementation, review, failed attempts and the investment in improving the factory. Comparisons are meaningful only when the tasks and quality requirements are comparable.</p>
          </div>
          <dl className={styles.metrics}>
            <div><dt>Accepted tasks</dt><dd>{formatMetric(measurement.accepted_tasks)}</dd></div>
            <div><dt>Tokens per comparable accepted task</dt><dd>{comparableRate}</dd>{comparable.length === 1 && <small>{comparable[0].candidate}</small>}</div>
            <div><dt>Usage coverage</dt><dd>{formatMetric(measurement.usage_coverage_percent, '%')}</dd></div>
            <div><dt>Quality gate rate</dt><dd>{formatMetric(measurement.quality_gate_rate_percent, '%')}</dd></div>
          </dl>
          {points.length ? (
            <figure className={styles.trend}>
              <figcaption>Observed tokens per accepted task. Each point represents a recorded date.</figcaption>
              {tokenPoints.length > 0 && <svg viewBox="0 0 600 160" role="img" aria-label="Token observations by date. Exact values follow in the table.">
                <path d="M 20 140 H 580" stroke="currentColor" />
                {tokenPoints.map((point, index) => <circle key={index}
                  cx={tokenPoints.length === 1 ? 300 : 20 + index * 560 / (tokenPoints.length - 1)}
                  cy={140 - 120 * (tokenRate(point.tokens, point.accepted_tasks) ?? 0) / scale}
                  r="5" fill="currentColor"><title>{point.date}</title></circle>)}
              </svg>}
              <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable evidence table">
                <table>
                  <caption>Observed outcomes and quality</caption>
                  <thead><tr><th scope="col">Date</th><th scope="col">Accepted tasks</th><th scope="col">Tokens per accepted task</th><th scope="col">Quality score</th><th scope="col">Quality coverage</th></tr></thead>
                  <tbody>{points.map((point, index) => <tr key={index}>
                    <td>{point.date}</td><td>{formatMetric(point.accepted_tasks)}</td>
                    <td>{formatMetric(tokenRate(point.tokens, point.accepted_tasks))}</td>
                    <td>{formatMetric(point.quality)}</td><td>{formatMetric(point.coverage, '%')}</td>
                  </tr>)}</tbody>
                </table>
              </div>
            </figure>
          ) : telemetry.historical_evidence
            ? <HistoricalMeasurement evidence={telemetry.historical_evidence} />
            : <p className={styles.emptyState}>Measurement framework under development; no verified results available yet.</p>}
        </Container>
      </section>

      <section className={styles.section} aria-labelledby="configuration-title">
        <Container variant="wide" padding="medium">
          <div className={styles.readingColumn}>
            <p className={styles.eyebrow}>Configuration experiment</p>
            <h2 id="configuration-title">Choose a setup by task</h2>
            <p>Different tasks may require different models, reasoning effort and reviewer structures. I compare the configurations against the same acceptance criteria before choosing a default.</p>
            <p className={styles.recommendation}>Current recommendation: keep the existing configuration while I gather repeated, fully measured comparisons at equivalent quality.</p>
          </div>
          {comparisons.length ? (
            <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable configuration comparisons">
              <table>
                <caption>Public configuration comparisons</caption>
                <thead><tr><th scope="col">Task class</th><th scope="col">Candidate</th><th scope="col">Samples</th><th scope="col">Quality evidence</th><th scope="col">Tokens per accepted task</th><th scope="col">Decision</th></tr></thead>
                <tbody>{comparisons.map((item, index) => (
                  <tr key={`${item.task_class}-${item.candidate}-${index}`}>
                    <td>{item.task_class}</td><td>{item.candidate}</td><td>{item.sample_size}</td>
                    <td>{item.quality_equivalent ? 'Equivalent in this cohort' : 'Not established'}</td>
                    <td>{formatMetric(item.tokens_per_accepted_task)}</td><td>{item.verdict}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className={styles.emptyState}>Insufficient evidence to select a configuration.</p>}
        </Container>
      </section>

      <section className={styles.sectionAlt} aria-labelledby="learning-title">
        <Container variant="wide" padding="medium">
          <div className={styles.readingColumn}>
            <h2 id="learning-title">What the factory has learned</h2>
            <p>The site already checks exported HTML, links and redirects. Reusing those checks gives later changes the same verification criteria. The telemetry importer follows the same pattern by checking counter overlap and rejecting unsupported export versions before a report is generated.</p>
          </div>
        </Container>
      </section>

      <section className={styles.section} aria-labelledby="method-title">
        <Container variant="wide" padding="medium">
          <div className={styles.readingColumn}>
            <p className={styles.eyebrow}>Method and limitations</p>
            <h2 id="method-title">Measure the whole accepted outcome</h2>
            <p>Comparisons include implementation, review, failed attempts, retries and one-time learning investment. Cached input remains part of input, and reasoning remains part of output when the provider reports it as a subset. Costs from actual bills and rate-based estimates remain separate.</p>
            <p>Not every runtime exposes complete usage counters. Missing measurements are marked as unavailable, and shared skill usage is not presented as individually measured consumption.</p>
            <ul className={styles.limitations}>
              {telemetry.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
            </ul>
            <p className={styles.methodVersion}>Projection schema {telemetry.schema_version} · Methodology {telemetry.methodology_version} · Snapshot date {telemetry.generated_at ?? 'unavailable'} · Coverage {formatMetric(measurement.usage_coverage_percent, '%')}</p>
          </div>
        </Container>
      </section>

      <section className={styles.finalSection} aria-labelledby="explore-title">
        <Container variant="wide" padding="medium">
          <h2 id="explore-title">Explore more of my work</h2>
          <p>Follow the decisions through my project archive and technical writing.</p>
          <ul>
            <li><Link href="/projects">Browse all projects</Link></li>
            <li><Link href="/blog">Read my technical articles</Link></li>
            <li><Link href="/speaker">Explore talks and recordings</Link></li>
          </ul>
        </Container>
      </section>
    </main>
  );
}

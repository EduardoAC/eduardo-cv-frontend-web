import type { Metadata } from 'next';
import Link from 'next/link';
import snapshot from '@/content/factory/telemetry-v1.0.0.json';
import { analyticsPath, caseStudyPath, entityKinds, entityPath, history, improvementPath } from '@/lib/factory/evolution';
import CostHistory from './CostHistory';
import { FactoryNav } from './FactorySections';
import EngineeringEvidence from './EngineeringEvidence';
import { learningArticles, learningPath } from '@/content/factory/learning';
import styles from './SoftwareFactoryPage.module.scss';

const telemetry = snapshot;
const comparisons: { task_class: string; candidate: string; sample_size: number; quality_equivalent: boolean; tokens_per_accepted_task: number | null; verdict: string }[] = snapshot.comparisons;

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
        <ol>
          <li><Link href="/projects">Projects</Link></li>
          <li aria-current="page">Building a Software Factory That Learns</li>
        </ol>
      </nav>

      <FactoryNav active="" />
      <header className={styles.hero} aria-labelledby="factory-title">
        <div className={styles.overviewHeroGrid}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Engineering experiment · Ongoing</p>
            <h1 id="factory-title">Building a Software Factory That Learns</h1>
            <p className={styles.lead}>What if every software engineering task made the next one cheaper, faster and more reliable?</p>
            <p className={styles.intro}>
              The Software Factory is my ongoing experiment in building an AI-assisted engineering system that accumulates reusable knowledge through skills, deterministic verification, specialised reviewers and acceptance harnesses. Rather than measuring success by how quickly AI generates code, I measure the quality of accepted outcomes, the cost of achieving them and whether the system improves with every iteration.
            </p>
          </div>
          <aside className={styles.overviewHeroPanel} aria-labelledby="loop-summary">
            <h2 id="loop-summary">Use real work to improve the next delivery</h2>
            <ol className={styles.process} aria-label="Discover, implement, verify, learn and reuse">
              {processSteps.map((step, index) => (
                <li key={step}>
                  <span>{step}</span>
                  {index < processSteps.length - 1 && <span className={styles.stepArrow} aria-hidden="true">→</span>}
                </li>
              ))}
            </ol>
            <p><Link href="#how-title">How the factory works</Link></p>
          </aside>
        </div>
        <div className={styles.signature} aria-hidden="true" />
      </header>

      <section className={styles.section} aria-labelledby="cost-title">
        <h2 id="cost-title">Cost per execution</h2>
        <p>The first automatically reconciled execution establishes a baseline for this checkout.</p>
        <CostHistory rows={history} />
        <p><Link href={analyticsPath}>Explore periods, entities and coverage</Link></p>
      </section>

      <section className={styles.section} aria-labelledby="efficiency-title">
        <h2 id="efficiency-title">Self-improvement efficiency</h2>
        <p>I track the investment in reusable changes and wait for comparable accepted work before I claim a saving.</p>
        <ul className={styles.linkList}>
          <li><Link href={improvementPath}>See the improvement history</Link></li>
          <li><Link href={caseStudyPath}>Building the Software Factory with the Software Factory</Link></li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="directory-title">
        <h2 id="directory-title">Meet the factory</h2>
        <ul className={styles.linkList}>{entityKinds.map((kind) =>
          <li key={kind}><Link href={entityPath(kind)}>{kind[0].toUpperCase() + kind.slice(1)}</Link></li>
        )}</ul>
      </section>

      <section className={styles.section} aria-labelledby="why-title">
        <div className={styles.readingColumn}>
          <p className={styles.eyebrow}>Why I am doing this</p>
          <h2 id="why-title">Why I use my own website</h2>
          <p>
            I use my own website as a real engineering environment. Every improvement is an opportunity to test how the factory discovers problems, implements changes, verifies results and turns what it learns into reusable capabilities.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="how-title">
        <p className={styles.eyebrow}>The working loop</p>
        <h2 id="how-title">How the factory works</h2>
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
            <p>Accepted changes, failed attempts and verified lessons inform future work. The public evidence gives each measured result its scope and limitations.</p>
          </article>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="accuracy-title">
        <div className={styles.readingColumn}>
          <p className={styles.eyebrow}>What counts as progress</p>
          <h2 id="accuracy-title">Accuracy comes first</h2>
          <p>The goal is not to minimise tokens at any cost. It is to reduce the total effort required to achieve a comparable, accepted outcome without lowering the quality bar.</p>
        </div>
      </section>

      <section className={`${styles.section} ${styles.evidenceSection}`} aria-labelledby="evidence-title">
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>Historical engineering observations</p>
          <h2 id="evidence-title">Evidence before efficiency claims</h2>
          <p>These records show accepted engineering outcomes alongside partial delivery observations. A token counter measures its own window. It cannot tell me the cost of the whole task when participants or phases are missing.</p>
        </div>
        <EngineeringEvidence />
      </section>

      <section className={styles.section} aria-labelledby="configuration-title">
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
      </section>

      <section className={styles.section} aria-labelledby="learning-title">
        <div className={styles.readingColumn}>
          <h2 id="learning-title">What I am learning</h2>
          <p>Three lessons from building and measuring the factory.</p>
          <ul className={styles.learningLinks}>
            {learningArticles.map((article) => (
              <li key={article.slug}>
                <Link href={learningPath(article.slug)}>{article.title}</Link>
                <p>{article.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="method-title">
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
      </section>

      <section className={styles.finalSection} aria-labelledby="explore-title">
        <h2 id="explore-title">Explore more of my work</h2>
        <p>Follow the decisions through my project archive and technical writing.</p>
        <ul>
          <li><Link href="/projects">Browse all projects</Link></li>
          <li><Link href="/blog">Read my technical articles</Link></li>
          <li><Link href="/speaker">Explore talks and recordings</Link></li>
        </ul>
      </section>
    </main>
  );
}

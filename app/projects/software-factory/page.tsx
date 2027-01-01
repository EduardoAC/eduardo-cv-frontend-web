import { archive, primaryArchiveDays } from '@/lib/factory/archive';
import type { Metadata } from 'next';
import Link from 'next/link';
import { analyticsPath, caseStudyPath, entities, entityKinds, entityPath, executionPath, executionTitle, experiments, feature, improvementLink, improvementPath, improvements } from '@/lib/factory/evolution';
import { compactTokens, featuredDate, featuredDelivery, featuredPrompts } from '@/lib/factory/featured-delivery';
import { learningArticles, learningPath, learningSummary } from '@/content/factory/learning';
import { EditorialCard, EditorialCards, EditorialNav, factoryImageSizes, factoryImageSource } from './FactoryEditorial';
import { EditorialProse } from './EditorialProse';
import FeaturedCostChart, { type ChartRow } from './FeaturedCostChart';
import { promptExecutions, promptSummaries } from '@/lib/factory/prompt-records';
import FeaturedConsumption from './FeaturedConsumption';
import { OverviewAverage, OverviewEvolution } from './OverviewDatasetViews';
import LearningLoop from './LearningLoop';
import styles from './Overview.module.scss';
import FactoryImage from './FactoryImage';
import editorialStyles from './FactoryEditorial.module.scss';

const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const pagePath = '/projects/software-factory';
const pageTitle = 'Building a Software Factory That Learns | Eduardo Aparicio Cardenes';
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

const directory = {
  agents: { title: 'Agents', description: 'Specialists with explicit responsibilities, review contracts and execution evidence.', links: [
    ['engineering-quality-reviewer', 'Engineering'], ['design-style-reviewer', 'Design'], ['seo-release-reviewer', 'SEO'],
  ] },
  skills: { title: 'Skills', description: 'Tracked engineering knowledge that carries learning from one task into another.', links: [
    ['software-factory', 'Orchestration'], ['web-experience-design', 'Design'], ['web-quality', 'Quality'],
  ] },
  tools: { title: 'Tools', description: 'Deterministic collection and verification, with observed invocations and timing where available.', links: [
    ['shell', 'Shell'], ['collector', 'Native collector'], ['report', 'Reporting'],
  ] },
} as const;

const iconPaths = {
  agents: 'M16 4v5M10 16h2m8 0h2M11 21h10M3 15v6M29 15v6 M9 9h14a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4Z',
  skills: 'M16 8C11 4 6 5 3 6v20c4-2 8-2 13 1 5-3 9-3 13-1V6c-3-1-8-2-13 2v19',
  tools: 'M7 5h18a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Zm2 7 5 4-5 4m8 0h7',
} as const;

export default function SoftwareFactoryPage() {
  const { details, closeout, rootTokens, roots } = featuredDelivery;
  // The public receipt catalogue is loaded on the server, not in the chart bundle.
  // Keep exclusive root counters separate from reviewer/delegate totals.
  const historicalRows: ChartRow[] = promptExecutions.map((execution) => {
    const root = execution.streams.find((stream) => stream.parent === null);
    const tokens = root?.exclusive?.total_tokens ?? null;
    return {
      id: execution.id, title: executionTitle(execution), date: execution.cutoff.slice(0, 10),
      at: execution.cutoff, href: executionPath(execution.id), measured: tokens !== null,
      tokens, seconds: execution.duration / 1_000, estimate: null, provenance: 'Published record',
    };
  });
  // promptSummaries excludes original prompts whose cutoff already has a public receipt.
  promptSummaries.forEach((prompt) => {
    historicalRows.push({
      id: prompt.id, title: featuredPrompts.find(({ cutoff }) => cutoff === prompt.cutoff)?.title ?? prompt.role,
      date: prompt.cutoff.slice(0, 10), at: prompt.cutoff, href: caseStudyPath,
      measured: true, tokens: prompt.usage.total_tokens, seconds: null, estimate: null,
      provenance: prompt.provenance === 'canonical' ? 'Canonical summary' : 'Recovered native summary',
    });
  });
  const originalRows: ChartRow[] = featuredPrompts.map((prompt) => ({
    id: prompt.id, title: prompt.title, date: prompt.date, at: prompt.cutoff,
    href: caseStudyPath, measured: prompt.measured, tokens: prompt.tokens, seconds: null, estimate: null,
    provenance: prompt.provenance === 'canonical' ? 'Canonical' : 'Recovered native',
  }));
  const caseStudy = learningArticles.find((article) => learningPath(article.slug) === caseStudyPath);
  const cover = caseStudy?.coverImage?.contexts.related;
  const minutes = Math.round((Date.parse(details.finished) - Date.parse(details.started)) / 60_000);
  const kpis = [
    ['Measured root consumption', compactTokens(rootTokens), '', `Tokens · ${roots} reconciled prompts`],
    ['Independent release audit', details.quality.score, '/100', `${details.quality.hardGates.length} hard gates passed`],
    ['Delivery elapsed time', minutes, ' min', 'Original Evolution feature'],
    ['Deterministic closeout', Math.round(closeout.elapsedMs), ' ms', `${closeout.modelRequests} additional model requests`],
  ] as const;
  const structuredData = {
    '@context': 'https://schema.org', '@type': 'CreativeWork',
    name: 'Building a Software Factory That Learns', url: `${baseUrl}${pagePath}`, description: pageDescription,
    author: { '@type': 'Person', name: 'Eduardo Aparicio Cardenes', url: baseUrl }, inLanguage: 'en-GB',
  };

  return <main>
    <script type="application/ld+json" nonce="structured-data-nonce" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    <div className={`${editorialStyles.container} ${styles.overview}`}>
      <EditorialNav section="" items={[
        { label: 'Projects', href: '/projects' },
        { label: 'Software Factory' },
      ]} />
      <header className={`${editorialStyles.heading} ${styles.hero}`} id="overview">
        <p className={styles.eyebrow}>Engineering experiment · Ongoing</p>
        <h1 className="text-align-left">Building a Software Factory That Learns</h1>
        <p className={styles.lead}>What if every engineering task made the next one cheaper, faster and more reliable?</p>
        <EditorialProse>
          <p>I use my own website as a real engineering environment to explore how AI agents, reusable skills and deterministic verification can improve the way we build software. I measure the resources each task consumes, assess the quality of the outcome and turn what I learn into reusable engineering practices.</p>
          <p>The goal is to understand whether comparable work becomes cheaper, faster and more reliable without compromising quality. I share the results, decisions and measurement limitations so other engineers can apply what I learn.</p>
        </EditorialProse>
        <div className={styles.actions}>
          <Link className={styles.primary} href="#cost">Explore the analytics</Link>
          <Link href={caseStudyPath}>Read the latest case study</Link>
        </div>
      </header>

      <LearningLoop />

      <section className={styles.section} aria-labelledby="experiment-metrics">
        <EditorialProse>
          <h2 id="experiment-metrics">The experiment in numbers</h2>
          <p>Original Evolution feature · {featuredDate}</p>
        </EditorialProse>
        <dl className={styles.kpis} aria-label="Original Evolution feature at a glance">
          {kpis.map(([label, value, unit, hint]) => <div key={label}>
            <dt>{label}</dt>
            <dd><strong>{value}<small>{unit}</small></strong><span>{hint}</span></dd>
          </div>)}
        </dl>
      </section>

      <section className={styles.section} id="cost" aria-labelledby="evidence-title">
        <EditorialProse>
          <h2 id="evidence-title">What does engineering delivery cost?</h2>
          <p>Token consumption reveals how much model work was observed. It does not, by itself, establish billed cost or efficiency. Explore the recorded executions and the limits of their measurements.</p>
        </EditorialProse>
        <div className={styles.analytics}>
          <OverviewAverage><FeaturedCostChart archiveDays={primaryArchiveDays} archiveThrough={archive.through} history={historicalRows} featured={originalRows} /></OverviewAverage>
          <OverviewEvolution><FeaturedConsumption /></OverviewEvolution>
        </div>
        <Link className={styles.textAction} href={analyticsPath}>Explore all analytics</Link>
      </section>

      <section id="case-study" className={styles.section} aria-labelledby="efficiency-title">
        <EditorialProse>
          <h2 id="efficiency-title">Does the factory become more efficient?</h2>
          <p>Improving the factory consumes resources. I record that investment and compare later accepted work against equivalent quality requirements. Savings are only established when the evidence supports them.</p>
        </EditorialProse>
        <article className={`${styles.panel} ${styles.story}`}>
          {(cover || caseStudy?.image) && <FactoryImage image={cover ? factoryImageSource(cover, factoryImageSizes.story) : undefined} fallbackSrc={caseStudy?.image ?? undefined} alt={caseStudy?.imageAlt ?? ''} className={styles.storyImage} />}
          <div className={styles.storyBody}>
            <p className={styles.eyebrow}>Featured case study · {featuredDate}</p>
            <h3>{caseStudy?.title}</h3>
            {caseStudy && <p>{learningSummary(caseStudy)}</p>}
            <Link className={styles.textAction} href={caseStudyPath}>Read the complete case study</Link>
          </div>
          <div className={styles.storyEvidence}>
            <div className={styles.compare}>
              <div><h4>Before</h4><ul><li>Wrong-worktree capture configuration</li><li>Selected historical windows</li><li>Limited relationship navigation</li></ul></div>
              <div><h4>After</h4><ul><li>Automatic root capture verified</li><li>Reconciled prompt evidence</li><li>Linked agents, skills and tools</li></ul></div>
            </div>
            <dl className={styles.investment}>
              <div><dt>Shared preflight investment</dt><dd>{compactTokens(feature.setupUsage.total_tokens)} tokens</dd></div>
              <div><dt>Savings and break-even</dt><dd>Not established</dd></div>
            </dl>
          </div>
        </article>
        <Link className={styles.textAction} href={improvementPath}>Explore improvements</Link>
      </section>

      <section className={styles.section} aria-labelledby="directory-title">
        <EditorialProse>
          <h2 id="directory-title">Meet the factory</h2>
          <p>Agents execute and review work, skills preserve engineering knowledge, and tools perform operations and checks. Explore how these capabilities work together and what has been measured.</p>
        </EditorialProse>
        <div className={styles.directory}>
          {entityKinds.map((kind) => {
            const { title, description, links } = directory[kind];
            const count = entities.filter((item) => item.kind === kind).length;
            return <article key={kind} className={`${styles.panel} ${styles.entity}`}>
              <div className={styles.entityTop}><svg viewBox="0 0 32 32" aria-hidden="true"><path d={iconPaths[kind]} /></svg><strong>{count}</strong></div>
              <h3>{title}</h3><p>{description}</p>
              <div className={styles.profileLinks}>
                {links.map(([slug, label]) => <Link key={slug} href={entityPath(kind, slug)}>{label}</Link>)}
              </div>
              <Link className={styles.textAction} href={entityPath(kind)}>Explore all {count} {kind}</Link>
            </article>;
          })}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="improved-title">
        <EditorialProse>
          <h2 id="improved-title">What has improved</h2>
          <p>See the engineering decisions, their observed outcomes and the next validation needed.</p>
        </EditorialProse>
        <EditorialCards>
          {improvements.map((item) => <EditorialCard key={item.slug} title={item.title} href={improvementLink(item.slug)}
            date={item.date} summary={item.result} headingLevel={3} action="Read improvement" />)}
        </EditorialCards>
      </section>

      <section className={styles.section} aria-labelledby="learning-title">
        <EditorialProse>
          <h2 id="learning-title">What I am learning</h2>
          <p>Practical lessons from the experiment, with evidence and takeaways that other engineers can apply.</p>
        </EditorialProse>
        <EditorialCards className={styles.lessonCards}>
          {learningArticles.slice(1, 4).map((article) => <EditorialCard key={article.slug} title={article.title} href={learningPath(article.slug)}
            date={article.date} readingTime={article.readingTime} summary={learningSummary(article)} headingLevel={3} action="Read article"
            image={article.coverImage?.contexts.card ?? undefined} imageSizes={factoryImageSizes.lessons}
            imageFallbackSrc={article.image ?? undefined} imageAlt={article.imageAlt ?? undefined} />)}
        </EditorialCards>
        <Link className={styles.textAction} href={pagePath + '/learning'}>All engineering lessons</Link>
      </section>

      <section className={styles.section} aria-labelledby="method-title">
        <EditorialProse>
          <h2 id="method-title">Measurement methodology</h2>
          <p>Figures retain their original measurement windows. Missing attribution, overlapping reviewer streams and unavailable monetary costs are reported explicitly. The original Evolution feature covers {featuredPrompts.length} reconciled root prompts.</p>
          <p><Link href={analyticsPath + '#method'}>Read accounting details.</Link> <Link href={analyticsPath + '#background'}>Read how I run the factory.</Link></p>
          <ul>{experiments.map(({ id, label }) => <li key={id}><Link href={analyticsPath + '#' + id}>{label}</Link></li>)}</ul>
        </EditorialProse>
      </section>
    </div>
  </main>;
}

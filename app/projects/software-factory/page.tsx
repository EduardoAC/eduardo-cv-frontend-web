import type { Metadata } from 'next';
import Link from 'next/link';
import { analyticsPath, caseStudyPath, entities, entityKinds, entityPath, experiments, feature, improvementLink, improvementPath, improvements } from '@/lib/factory/evolution';
import { compactTokens, featuredDate, featuredDelivery, featuredPrompts } from '@/lib/factory/featured-delivery';
import { learningArticles, learningPath } from '@/content/factory/learning';
import { FactoryNav } from './FactorySections';
import FeaturedCostChart from './FeaturedCostChart';
import FeaturedConsumption from './FeaturedConsumption';
import LearningLoop from './LearningLoop';
import styles from './Overview.module.scss';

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

  return <main className={styles.overview}>
    <script type="application/ld+json" nonce="structured-data-nonce" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <Link href="/projects">Projects</Link> <span aria-hidden="true">›</span> <span aria-current="page">Software Factory</span>
    </nav>
    <FactoryNav active="" className={styles.tabs} />
    <header className={styles.hero} id="overview">
      <div>
        <p className={styles.eyebrow}>Engineering experiment · Ongoing</p>
        <h1>Building a Software Factory That Learns</h1>
        <p className={styles.lead}>What if every engineering task made the next one cheaper, faster and more reliable?</p>
        <p className={styles.intro}>I use my own website to test how AI agents, reusable skills and deterministic verification can improve engineering outcomes. Here I share what works, what it costs and what I learn along the way.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="#cost">Explore the evidence ↓</Link>
          <Link href={caseStudyPath}>Read the latest case study ↗</Link>
        </div>
      </div>
      <LearningLoop />
    </header>

    <dl className={styles.kpis} aria-label="Original Evolution feature at a glance">
      {kpis.map(([label, value, unit, hint]) => <div key={label}>
        <dt>{label}</dt>
        <dd><strong>{value}<small>{unit}</small></strong><span>{hint}</span></dd>
      </div>)}
    </dl>

    <section id="cost" aria-labelledby="evidence-title">
      <div className={styles.sectionHeading}>
        <div><p className={styles.eyebrow}>Measured engineering · {featuredDate}</p>
          <h2 id="evidence-title">Cost per execution</h2><p>How much work went into building the factory itself?</p></div>
        <Link href={analyticsPath}>Explore all analytics →</Link>
      </div>
      <div className={styles.analytics}><FeaturedCostChart /><FeaturedConsumption /></div>
    </section>

    <section id="case-study" className={styles.section} aria-labelledby="efficiency-title">
      <div className={styles.sectionHeading}>
        <div><p className={styles.eyebrow}>The factory in action</p>
          <h2 id="efficiency-title">Self-improvement efficiency</h2>
          <p>Investment today, measurable returns through future comparable work.</p></div>
        <Link href={improvementPath}>All improvements →</Link>
      </div>
      <article className={`${styles.panel} ${styles.story}`}>
        <div className={styles.storyBody}>
          <p className={styles.eyebrow}>Featured case study · {featuredDate}</p>
          <h3>Building the Software Factory with the Software Factory</h3>
          <p>The collector worked in tests but had not captured a prompt in the actual checkout. Fixing that gap created a measured foundation for the next delivery, along with reusable verification rules.</p>
          <Link href={caseStudyPath}>Read the complete case study →</Link>
        </div>
        <div>
          <div className={styles.compare}>
            <div><h4>Before</h4><ul><li>Wrong-worktree capture configuration</li><li>Selected historical windows</li><li>Limited relationship navigation</li></ul></div>
            <div><h4>After</h4><ul><li>Automatic root capture verified</li><li>Reconciled prompt evidence</li><li>Linked agents, skills and tools</li></ul></div>
          </div>
          <dl className={styles.investment}>
            <div><dt>Shared preflight investment</dt><dd>{compactTokens(feature.setupUsage.total_tokens)} tokens</dd></div>
            <div><dt>Savings &amp; break-even</dt><dd>Not established</dd></div>
          </dl>
        </div>
      </article>
    </section>

    <section className={styles.section} aria-labelledby="directory-title">
      <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>Explore the system</p>
        <h2 id="directory-title">Meet the factory</h2>
        <p>Follow the relationships between specialist roles, reusable guidance and executable tools.</p></div></div>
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
            <Link href={entityPath(kind)}>Explore all {count} {kind} →</Link>
          </article>;
        })}
      </div>
    </section>

    <div className={`${styles.section} ${styles.lower}`}>
      <section className={styles.panel} aria-labelledby="improved-title">
        <p className={styles.eyebrow}>Engineering changes</p><h2 id="improved-title">What has improved</h2>
        <ol className={styles.timeline}>
          {improvements.map((item) => <li key={item.slug}>
            <Link href={improvementLink(item.slug)}>{item.title}</Link>
            <p><time dateTime={item.date}>{new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(item.date))}</time> · {item.slug === improvements[0].slug ? 'Automatic root capture verified.' : 'Keep measurement boundaries explicit.'}</p>
          </li>)}
          <li><Link href={learningPath('visual-regression-is-not-a-design-review')}>Design authority, not just regression</Link><p>Earlier learning · Verify the right design baseline.</p></li>
        </ol>
      </section>
      <section className={styles.panel} aria-labelledby="learning-title">
        <p className={styles.eyebrow}>Engineering notes</p><h2 id="learning-title">What I am learning</h2>
        <ul className={styles.articles}>
          {learningArticles.slice(1, 4).map((article) => <li key={article.slug}>
            <Link href={learningPath(article.slug)}>{article.title}</Link><p>{article.summary ?? article.description}</p>
          </li>)}
        </ul>
      </section>
    </div>

    <p className={styles.method} id="method-title"><strong>Measurement methodology.</strong> Figures describe the original Evolution feature ({featuredPrompts.length} reconciled root prompts). Reviewer inclusion, exclusive skill and tool costs, and historical rates remain unresolved. Efficiency requires comparable accepted outcomes. <Link href={analyticsPath + '#method'}>Read accounting details.</Link> <Link href={analyticsPath + '#background'}>Read how I run the factory.</Link></p>
    {experiments.map(({ id, label }) => <p className={styles.method} key={id}><Link href={analyticsPath + '#' + id}>{label}</Link></p>)}
  </main>;
}

import type { Metadata } from 'next';
import Image from '@/components/SiteImage';
import Link from 'next/link';
import Breadcrumbs from '@/components/content/Breadcrumbs';
import { getPostMetaBySlug } from '@/lib/blog/markdown';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import { formatAppearanceDate, getAppearanceById, talkPath } from '@/lib/speaker/appearances';
import type { Appearance } from '@/lib/speaker/model';
import { getResourceAvailability } from '@/lib/speaker/resources';
import styles from './PrerenderSpaPage.module.scss';

const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const pagePath = '/projects/prerender-spa-without-nuxt-nextjs';
const pageHeading = 'Prerender an existing Vue or React SPA without Nuxt or Next.js';
const pageTitle = 'Prerender an Existing Vue or React SPA Without Nuxt or Next.js | Eduardo Aparicio Cardenes';
const pageDescription =
  'Add static site generation to an existing Vue or React SPA without Nuxt or Next.js. A runnable demo compares the SPA, an SSG wrapper and SSR, as the customer feels them.';
// Captured from the side by side race on the static demo, with a slowed network and CPU, metric tiles hidden.
const heroImage = {
  src: '/images/projects/prerender-spa-race-1280.webp',
  ...getSiteImageDimensions('/images/projects/prerender-spa-race-1280.webp', { width: 1280, height: 706 }),
  alt: 'Two Prerender Pay checkouts loading side by side. The Vue SPA still shows grey skeleton blocks, while the Vue SSG wrapper already shows the payment form with its Pay button disabled.',
};

const repository = 'https://github.com/EduardoAC/prerender-spa-without-nuxt-nextjs';
const folder = (name: string) => `${repository}/tree/main/projects/${name}`;
const staticDemo = 'https://eduardoac.github.io/prerender-spa-without-nuxt-nextjs/';
const januaryTalkId = 'ai-js-monthly-london-january-2027';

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
    images: [{ url: heroImage.src, width: heroImage.width, height: heroImage.height, alt: heroImage.alt }],
  },
  twitter: {
    card: 'summary_large_image',
    title: pageTitle,
    description: pageDescription,
    images: [{ url: heroImage.src, alt: heroImage.alt }],
    creator: '@eduardoac',
    site: '@eduardoac',
  },
};

// One row per talk, upcoming first, then newest first. Two deliveries of one talk share a row.
const talkRows: { ids: string[]; lines: string[] }[] = [
  { ids: [januaryTalkId], lines: ['The talk’s own demo. Start with the race, then read the handoff.'] },
  { ids: ['halfstack-vienna-2026'], lines: ['The final chapter, the customer’s wait, as a race you can rerun on your own network.'] },
  { ids: ['react-alicante-2026', 'cityjs-london-2026'], lines: [
    'React Alicante: the third lever, moving suitable work out of runtime, as code you can run in React as well as Vue.',
    'CityJS London: where the hybrid SSG idea was first shown, in Vue.',
  ] },
];

const strategies = [
  { framework: 'Vue 3.5', cells: [
    ['vue-spa', 'Vite, runtime start-up chain'],
    ['vue-ssg', 'vite-ssg around the unchanged SPA'],
    ['vue-ssr', 'Nuxt 4'],
  ] },
  { framework: 'React 19', cells: [
    ['react-spa', 'Vite, runtime start-up chain'],
    ['react-ssg', 'A small prerender script around the unchanged SPA'],
    ['react-ssr', 'Next.js 16 App Router'],
  ] },
] as const;

const strategyHeads = ['SPA', 'SSG wrapper around the SPA', 'SSR'];

const companions = [
  ['edge', 'A local stand-in for CloudFront and S3 that runs the same CloudFront Function as production. It picks the prerendered file per market, locale and journey, with the SPA as the fallback.'],
  ['showcase', 'The host app. It races the six checkouts side by side, runs the lab with a slowed CPU and fills in what each option costs.'],
  ['infra', 'An AWS CDK stack that deploys the static variants to S3 and CloudFront behind that function.'],
] as const;

const customerView = [
  ['Before the form', 'A blank frame, then a skeleton', 'A blank frame, until the page arrives from the CDN', 'A blank frame, while a server builds the page'],
  ['The form appears', 'After the whole start-up chain', 'In the first HTML response, from the CDN edge', 'In the first HTML response, after a round trip to the origin'],
  ['Pay works', 'As soon as the form appears', 'When the same live calls finish, about when the SPA is ready', 'After hydration and the handshake, last of the three'],
  ['Who pays', 'The customer, in serial waits', 'The team: a build per page, and the handoff', 'Infrastructure: a server on every request, and a migration'],
] as const;

const boundary = {
  build: ['Market and locale', 'Journey: deposit or withdrawal', 'Translations and theme', 'Payment method layout'],
  runtime: ['User session and balance', 'Feature flags and experiment arms', 'Method eligibility', 'Host channel: web, Android or iOS'],
};

const customerHeads = ['SPA', 'SSG wrapper', 'SSR (Nuxt or Next.js)'];

const wrapperSteps = [
  ['The unchanged SPA', <>Each wrapper holds a byte-identical copy of its SPA’s <code>src/</code>, and CI fails if they drift. Everything the wrapper adds lives next to that copy, so the “no rewrite” claim is a check, not a promise.</>],
  ['Build-time stand-ins', <>At build time there is no customer, so the wrapper renders neutral stand-ins: no session, no channel, a “checking” state instead of an empty account. The boundary rule above decides what gets a stand-in.</>],
  ['The edge chooses the file', <>A CloudFront Function on viewer request reads the market from the host, the journey from the path and the locale from the query, and serves the matching prerendered page. Anything it doesn’t know gets the SPA.</>],
  ['The client upgrade', <>In the browser, the wrapper swaps the stand-ins for live values in a fixed order, then mounts the live app over the prerendered page. The form stays disabled until then, so a tap can’t act on build-time data.</>],
] as const;

const metrics = [
  ['TTFB', 'Time to the first byte: from the CDN edge for static pages, from the origin for SSR.'],
  ['FCP', 'The first paint, a skeleton or the form.'],
  ['LCP', 'Largest Contentful Paint: the payment form on screen.'],
  ['Ready', 'The demo’s own mark: tapping Pay works.'],
  ['TBT', 'Total Blocking Time: main-thread work that delays a response.'],
  ['INP', 'Interaction to Next Paint: how quickly a tap responds.'],
  ['CLS', 'Cumulative Layout Shift: whether the page moves while it loads.'],
] as const;

// Each article with one clause on why it matters next to the demo.
const furtherReading = [
  ['critical-path-principles-for-web-performance', 'The three principles behind the demo, and the payment journey that led to them.'],
  ['frontend-infrastructure-at-scale-aws-s3-cloudfront-migration', 'Moving the S3 and CloudFront delivery an edge function relies on, without customer disruption.'],
  ['the-initialisation-trap-in-typescript', 'Modelling the not-ready state honestly: the problem the build-time stand-ins solve.'],
  ['from-release-candidates-to-continuous-deployment-player-cashier-journey', 'Shipping changes like the wrapper in small, frequent releases.'],
  ['outside-in-testing-strategy-building-confidence-for-continuous-deployment', 'Testing from the outside in, the way the handoff tests check the wrapper.'],
] as const;

function TalkRow({ talks, lines }: { talks: Appearance[]; lines: string[] }) {
  const [first] = talks;
  const upcoming = first.status === 'upcoming';
  return <li className={styles.talk}>
    <div className={styles.talkWhen}>
      {talks.map((talk) => <p key={talk.id}>
        <span>{talk.event}</span>
        {talk.date && <time dateTime={talk.date}>{formatAppearanceDate(talk)}</time>}
      </p>)}
      {upcoming && <p className={styles.upcoming}>Upcoming</p>}
    </div>
    <div className={styles.talkWhat}>
      <h3>{first.title}</h3>
      {lines.map((line) => <p key={line}>{line}</p>)}
      <p className={styles.talkLinks}>
        {talks.map((talk) => <Link key={talk.id} href={talkPath(talk.slug)} prefetch={false}>
          {talks.length > 1 ? `The ${talk.event} talk` : getResourceAvailability(talk).video ? 'Watch the talk' : 'Talk details'}
        </Link>)}
      </p>
    </div>
  </li>;
}

export default function PrerenderSpaPage() {
  const januaryTalk = getAppearanceById(januaryTalkId);
  const rows = talkRows.flatMap(({ ids, lines }) => {
    const talks = ids.map(getAppearanceById).filter((talk): talk is Appearance => Boolean(talk));
    return talks.length ? [{ talks, lines }] : [];
  });
  const reading = furtherReading.flatMap(([slug, why]) => {
    const post = getPostMetaBySlug(slug);
    return post ? [{ post, why }] : [];
  });
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: pageHeading,
    description: pageDescription,
    url: `${baseUrl}${pagePath}`,
    codeRepository: repository,
    programmingLanguage: 'TypeScript',
    license: 'https://opensource.org/licenses/MIT',
    inLanguage: 'en-GB',
    author: {
      '@type': 'Person',
      name: 'Eduardo Aparicio Cardenes',
      url: 'https://eduardoac.dev',
      sameAs: ['https://github.com/EduardoAC'],
    },
  };

  return <main>
    <script type="application/ld+json" nonce="structured-data-nonce" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    <div className={styles.container}>
      <Breadcrumbs items={[
        { label: 'Home', href: '/' },
        { label: 'Projects', href: '/projects' },
        { label: 'Prerender an existing SPA' },
      ]} />

      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1>{pageHeading}</h1>
          <p className={styles.answer}>Wrap the unchanged SPA in a separate build that renders one HTML page per market, locale and journey, serve those pages from the CDN you already have, and hand over to the live app in the browser.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href={repository}>Source code on GitHub</a>
            <a href={staticDemo}>Try the static demo</a>
            {januaryTalk && <Link href={talkPath(januaryTalk.slug)} prefetch={false}>The January talk</Link>}
          </div>
        </div>
        <figure className={styles.heroArt}>
          <Image src={heroImage.src} width={heroImage.width} height={heroImage.height} alt={heroImage.alt}
            sizes="(min-width: 78rem) 1168px, 92vw" preload />
          <figcaption>The side by side race on the static demo, on slow 4G with the CPU slowed four times. The SSG wrapper’s form is already on screen but still disabled, while the SPA shows its skeleton.</figcaption>
        </figure>
        <div className={styles.intro}>
          <p>This is prerendering, or static site generation (SSG), for an existing SPA, with no rewrite. The demo compares the SPA, an SSG wrapper and SSR, in Vue and React, on LCP and the other Core Web Vitals, so you can see the difference before you try it on your own app.</p>
          <p>Prerendering is usually sold as a reason to move to Nuxt or Next.js. It doesn’t have to be.</p>
          <p>The talks come from a real payment journey. What mattered there was the customer’s wait, not the framework behind it. Prerender Pay is the part you can run yourself: one fictional checkout, built six ways, so you don’t have to take my slides on trust.</p>
          <p>Building it taught me the uncomfortable part: prerendering moves paint, not readiness. The form arrives sooner, but Pay still waits for the same live calls. The SPA’s own start-up is still where the work is.</p>
        </div>
      </header>

      <section className={styles.section} aria-labelledby="talks-title">
        <h2 id="talks-title">Did you see the talk?</h2>
        <p>The demo supports three talks. Find yours, then go straight to the part it adds.</p>
        <ul className={styles.talks}>
          {rows.map(({ talks, lines }) => <TalkRow key={talks[0].id} talks={talks} lines={lines} />)}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="six-ways-title">
        <h2 id="six-ways-title">One checkout, six ways</h2>
        <p>Prerender Pay is a fictional multi-market checkout for deposits and withdrawals, embedded by host apps in an iframe. All six versions share the same components, theme, fixtures and start-up chain. Only the rendering strategy differs.</p>
        <div className={styles.tableFrame} tabIndex={0} role="region" aria-labelledby="six-ways-caption">
          <table className={styles.table}>
            <caption id="six-ways-caption">Framework by rendering strategy, each linked to its folder on GitHub</caption>
            <thead><tr><th scope="col">Framework</th>{strategyHeads.map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
            <tbody>
              {strategies.map(({ framework, cells }) => <tr key={framework}>
                <th scope="row">{framework}</th>
                {cells.map(([name, how], index) => <td key={name} data-label={strategyHeads[index]}><a href={folder(name)}><code>{name}</code></a><span>{how}</span></td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
        <dl className={styles.companions}>
          {companions.map(([name, what]) => <div key={name}>
            <dt><a href={folder(name)}><code>{name}</code></a></dt>
            <dd>{what}</dd>
          </div>)}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="compare-title">
        <h2 id="compare-title">SPA vs SSG wrapper vs SSR, as the customer feels it</h2>
        <p>A checkout feels fast at two moments: when the customer sees the payment form, and when tapping Pay works. Each strategy moves those moments differently, and each puts the cost somewhere else.</p>
        <div className={styles.tableFrame} tabIndex={0} role="region" aria-labelledby="compare-caption">
          <table className={styles.table}>
            <caption id="compare-caption">What the customer sees and who pays, by rendering strategy</caption>
            <thead><tr><th scope="col"><span className={styles.visuallyHidden}>Moment</span></th>{customerHeads.map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
            <tbody>
              {customerView.map(([moment, ...cells]) => <tr key={moment}>
                <th scope="row">{moment}</th>
                {cells.map((cell, index) => <td key={cell} data-label={customerHeads[index]}>{cell}</td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
        <p>The SSG wrapper puts the real form on screen first, but the same live calls still decide when Pay works, so the gap between the two is the part to watch. Shorten it the way you would speed up the SPA: fewer bytes, and fewer waits in a row.</p>
        <div className={styles.boundary}>
          <h3>Build time or runtime?</h3>
          <p>If it varies per user or per session, it stays in the SPA.</p>
          <div className={styles.boundaryLists}>
            <div>
              <h4>Known at build time: prerender it</h4>
              <ul>{boundary.build.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
            <div>
              <h4>Known only at runtime: keep it live</h4>
              <ul>{boundary.runtime.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          </div>
        </div>
        <p className={styles.verdict}>Every option is valid, and none is free. The SSG wrapper is worth it when the content is predictable per market, locale and journey. In return you accept two places that define the payment UI, stubs for client-only SDKs, and the question “build time or runtime?” on every change.</p>
      </section>

      <section className={styles.section} aria-labelledby="wrapper-title">
        <h2 id="wrapper-title">How the wrapper works</h2>
        <p>The Vue wrapper uses vite-ssg. The React wrapper uses a short prerender script with <code>renderToString</code>. Both follow the same four steps, in the order a request meets them.</p>
        <ol className={styles.steps}>
          {wrapperSteps.map(([title, body]) => <li key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </li>)}
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="measure-title">
        <h2 id="measure-title">What you can measure</h2>
        <p>The showcase gives you three experiments, each on its own page. The <a href={`${staticDemo}#/race`}>side by side race</a> starts the checkouts at once, for a market, locale, journey and network profile you choose. The <a href={`${staticDemo}#/lab`}>lab run</a> loads each checkout with a slowed CPU and films it. <a href={`${staticDemo}#/costs`}>What it costs</a> sets the trade-offs against the build reports and your own runs.</p>
        <dl className={styles.metrics}>
          {metrics.map(([name, meaning]) => <div key={name}><dt>{name}</dt><dd>{meaning}</dd></div>)}
        </dl>
        <p>The numbers are directional. Compare strategies within one metric, on the same page and profile. The static demo on GitHub Pages runs the four static variants over your own network, with no edge server, no Nuxt or Next.js and an approximate CPU slowdown in the browser.</p>
      </section>

      <section className={styles.section} aria-labelledby="run-title">
        <h2 id="run-title">Run it yourself</h2>
        <p>You need Node 24 and pnpm 12. Run <code>corepack enable pnpm</code> if pnpm is missing.</p>
        <pre className={styles.code}><code>{'pnpm install\npnpm start'}</code></pre>
        <p><code>pnpm start</code> builds everything, then serves the showcase at <code>http://localhost:8080</code>. The code is MIT licensed. To add the same wrapper to your own app, follow the step-by-step guide for <a href={`${folder('vue-ssg')}#add-ssg-to-your-own-vue-spa-step-by-step`}>a Vue SPA</a> or <a href={`${folder('react-ssg')}#add-ssg-to-your-own-react-spa-step-by-step`}>a React SPA</a>.</p>
      </section>

      {reading.length > 0 && <section className={styles.section} aria-labelledby="reading-title">
        <h2 id="reading-title">Further reading</h2>
        <ul className={styles.reading}>
          {reading.map(({ post, why }) => <li key={post.slug}>
            <Link href={`/blog/${post.slug}`} prefetch={false}>{post.title}</Link>
            <span>{why}</span>
          </li>)}
        </ul>
      </section>}
    </div>
  </main>;
}

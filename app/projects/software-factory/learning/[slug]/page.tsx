import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import BlogPost from '@/components/blog/BlogPost';
import { generateMetaTags } from '@/lib/blog/seo';
import { learningArticles, learningPath } from '@/content/factory/learning';
import { factoryPath } from '@/lib/factory/evolution';
import { FactoryNav } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Props = { params: Promise<{ slug: string }> };

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev';

async function lookup({ params }: Props) {
  const { slug } = await params;
  const post = learningArticles.find((article) => article.slug === slug);
  if (!post) notFound();
  const breadcrumbs = [
    { label: 'Projects', href: '/projects' },
    { label: 'Software Factory', href: factoryPath },
    { label: 'Learning', href: factoryPath + '/learning' },
    { label: post.title, isVisuallyHidden: true },
  ];
  return { post, breadcrumbs, meta: generateMetaTags(post, siteUrl, {
    path: learningPath(post.slug), breadcrumbs, section: 'Software Factory',
  }) };
}

export const dynamicParams = false;

export function generateStaticParams() {
  return learningArticles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { post, meta } = await lookup(props);
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: meta.canonical },
    authors: [{ name: meta.author, url: meta.authorUrl }],
    openGraph: meta.openGraph,
    twitter: meta.twitter,
  };
}

export default async function LearningArticlePage(props: Props) {
  const { post, meta, breadcrumbs } = await lookup(props);
  return <main>
    <script type="application/ld+json" nonce="structured-data-nonce"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(meta.structuredData).replace(/</g, '\\u003c') }} />
    <div className={`${styles.page} ${styles.articleNavigation}`}><FactoryNav active="learning" /></div>
    <BlogPost post={post} canonicalUrl={meta.canonical} breadcrumbs={breadcrumbs} relatedPosts={[]} seriesContext={null} />
  </main>;
}

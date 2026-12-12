import type { Metadata } from 'next';
import Link from 'next/link';
import Container from '@/components/layout/Container';
import { notFound } from 'next/navigation';
import BlogPost from '@/components/blog/BlogPost';
import { generateMetaTags } from '@/lib/blog/seo';
import { learningArticles, learningPath, learningSummary } from '@/content/factory/learning';
import { caseStudy, factoryPath } from '@/lib/factory/evolution';
import { EditorialNav } from '../../FactoryEditorial';
import styles from '../../FactoryEditorial.module.scss';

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
  const standfirst = post.slug === caseStudy
    ? 'I built the factory using the same engineering process it is designed to improve. The first challenge was not collecting more metrics. It was verifying that the measurements actually described the work being performed.'
    : learningSummary(post);

  return <main className={styles.detail}>
    <script type="application/ld+json" nonce="structured-data-nonce"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(meta.structuredData).replace(/</g, '\\u003c') }} />
    <EditorialNav section="learning" />
    <Container padding="small" variant="wide">
      <Link className={styles.back} href={factoryPath + '/learning'}>Back to Learning</Link>
    </Container>
    <BlogPost post={{ ...post, description: standfirst }} canonicalUrl={meta.canonical} breadcrumbs={breadcrumbs} relatedPosts={[]} seriesContext={null} />
  </main>;
}

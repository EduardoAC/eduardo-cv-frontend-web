import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BLOG_AUTHOR_PATH } from '@/lib/blog/author';
import { learningArticles, learningPath } from '@/content/factory/learning';
import { caseStudy } from '@/lib/factory/evolution';
import EvolutionEvidence from '../../EvolutionEvidence';
import { FactoryNav } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Props = { params: Promise<{ slug: string }> };

const factoryPath = '/projects/software-factory';
const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev';
const findArticle = (slug: string) => learningArticles.find((article) => article.slug === slug);

export const dynamicParams = false;

export function generateStaticParams() {
  return learningArticles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = findArticle((await params).slug);
  if (!article) notFound();
  const path = learningPath(article.slug);
  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: path },
    openGraph: {
      type: 'article',
      title: article.title,
      description: article.description,
      url: path,
      authors: [new URL(BLOG_AUTHOR_PATH, siteUrl).href],
    },
  };
}

export default async function LearningArticlePage({ params }: Props) {
  const article = findArticle((await params).slug);
  if (!article) notFound();

  return (
    <main className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <ol>
          <li><Link href="/projects">Projects</Link></li>
          <li><Link href={factoryPath}>Software Factory</Link></li>
          <li><Link href={factoryPath + '/learning'}>Learning</Link></li>
          <li aria-current="page">{article.title}</li>
        </ol>
      </nav>
      <FactoryNav active="learning" />
      <article className={styles.learningArticle}>
        <header>
          <h1>{article.title}</h1>
          <p>By <Link href={BLOG_AUTHOR_PATH}>Eduardo Aparicio Cárdenes</Link></p>
        </header>
        {article.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {article.slug === caseStudy && <EvolutionEvidence />}
        <footer><Link href={`${factoryPath}#evidence-title`}>Review the Software Factory engineering evidence</Link></footer>
      </article>
    </main>
  );
}

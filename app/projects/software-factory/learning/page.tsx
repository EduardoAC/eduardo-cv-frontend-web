/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import Card from '@/components/content/Card';
import { learningArticles, learningPath } from '@/content/factory/learning';
import { factoryPath } from '@/lib/factory/evolution';
import { FactoryHeader, factoryMetadata } from '../FactorySections';
import styles from '../SoftwareFactoryPage.module.scss';

export const metadata = factoryMetadata('Software Factory learning',
  'First-person case studies about engineering outcomes, measurement and reusable guidance.', factoryPath + '/learning');

export default function LearningPage() {
  return <main className={styles.page}>
    <FactoryHeader section="learning" title="What I am learning" />
    <ul className={`${styles.directory} ${styles.learningCards}`}>{learningArticles.map((article) => {
      const image = article.coverImage?.contexts.card;
      return <li key={article.slug}><Card>
        {image && <img src={image.src} srcSet={image.srcSet} sizes="(min-width: 760px) 360px, 100vw"
          width={image.width} height={image.height} alt={article.imageAlt ?? ''} loading="lazy" decoding="async" />}
        <h2><Link href={learningPath(article.slug)}>{article.title}</Link></h2>
        <p>{article.description}</p>
      </Card></li>;
    })}</ul>
  </main>;
}

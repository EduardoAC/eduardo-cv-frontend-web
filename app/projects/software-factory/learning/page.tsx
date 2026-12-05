import Link from 'next/link';
import { learningArticles, learningPath } from '@/content/factory/learning';
import { factoryPath } from '@/lib/factory/evolution';
import { FactoryHeader, factoryMetadata } from '../FactorySections';
import styles from '../SoftwareFactoryPage.module.scss';

export const metadata = factoryMetadata('Software Factory learning',
  'First-person case studies about engineering outcomes, measurement and reusable guidance.', factoryPath + '/learning');

export default function LearningPage() {
  return <main className={styles.page}>
    <FactoryHeader section="learning" title="What I am learning" />
    <ul className={styles.directory}>{learningArticles.map((article) => <li key={article.slug}>
      <h2><Link href={learningPath(article.slug)}>{article.title}</Link></h2>
      <p>{article.description}</p>
    </li>)}</ul>
  </main>;
}

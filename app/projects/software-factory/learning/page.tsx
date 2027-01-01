import { learningArticles, learningPath, learningSummary } from '@/content/factory/learning';
import { factoryPath } from '@/lib/factory/evolution';
import { EditorialArchive, EditorialCard, EditorialCards, factoryImageSizes } from '../FactoryEditorial';
import { factoryMetadata } from '../FactorySections';
import styles from '../FactoryEditorial.module.scss';

export const metadata = factoryMetadata('Software Factory learning',
  'First-person case studies about engineering outcomes, measurement and reusable guidance.', factoryPath + '/learning');

export default function LearningPage() {
  return <EditorialArchive section="learning" title="What I am learning"
    lead="Practical lessons from building an AI-assisted engineering system. I share decisions that worked, mistakes worth avoiding and techniques you can apply in your own projects.">
    <EditorialCards className={styles.learningCards}>{learningArticles.map((article) =>
      <EditorialCard reference="article" key={article.slug} title={article.title} href={learningPath(article.slug)}
        date={article.date} action="Read article" summary={learningSummary(article)} readingTime={article.readingTime}
        image={article.coverImage?.contexts.card ?? undefined} imageSizes={factoryImageSizes.learning}
        imageFallbackSrc={article.image ?? undefined} imageAlt={article.imageAlt ?? undefined} />,
    )}</EditorialCards>
  </EditorialArchive>;
}

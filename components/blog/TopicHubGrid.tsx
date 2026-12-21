import Link from 'next/link';
import type { BlogTopicSummary } from '@/lib/blog/topics';
import Card from '../content/Card';
import topicCard from '../content/TopicCard.module.scss';
import styles from './Blog.module.scss';

interface TopicHubGridProps {
  topics: ReadonlyArray<BlogTopicSummary>;
}

export function TopicHubGrid({ topics }: Readonly<TopicHubGridProps>) {
  if (topics.length === 0) {
    return null;
  }

  return (
    <section className={styles['topic-hub-section']} aria-labelledby="blog-topics-heading">
      <div className={styles['topic-hub-header']}>
        <h2 id="blog-topics-heading" className="heading4">
          Start by topic
        </h2>
        <p className={styles['topic-hub-intro']}>
          These are the main areas the blog is organised around. Start with a topic page if you want a clearer route
          into the archive.
        </p>
      </div>

      <ul className={styles['topic-hub-grid']}>
        {topics.map((topic) => (
          <li key={topic.slug}>
            <Card className={topicCard.card}>
              <div className={topicCard.meta}>
                <span className={topicCard.count}>
                  {topic.count} post{topic.count === 1 ? '' : 's'}
                </span>
              </div>
              <h3 className={topicCard.title}>{topic.name}</h3>
              <p className={topicCard.description}>{topic.description}</p>
              <Link className={`snap-link snap-read-more ${topicCard.cta}`} href={topic.href}>
                Explore topic
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

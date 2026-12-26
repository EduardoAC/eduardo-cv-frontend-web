import Image from 'next/image';
import { EXPERIENCE_LOGO_IMAGE_SIZES } from '@/lib/images/siteSizes';
import Link from 'next/link';
import Tag from '@/components/content/Tag';
import styles from './MyExperience.module.scss';

interface ExperienceBlockProps {
  startDate: string;
  endDate: string;
  company: string;
  position: string;
  description: string;
  website?: string;
  logo?: string;
  logoDark?: string;
  logoAlt?: string;
  articles?: { title: string; slug: string }[];
  technologies?: string[];
}

export default function ExperienceBlock({
  startDate,
  endDate,
  company,
  position,
  description,
  website,
  logo,
  logoDark,
  logoAlt,
  articles = [],
  technologies = [],
}: ExperienceBlockProps) {
  return (
    <div className={styles.experience_block}>
      <div className={styles.timeline_dot}></div>
      <div className={styles.date_range}>
        <span>{endDate}</span>
        <span>{startDate}</span>
      </div>
      <div className={styles.content}>
        <div className={styles.logo_container}>
          <Image
            className={logoDark ? styles.logoLight : undefined}
            src={logo || '/images/defaultImage-optimized-1280.webp'}
            alt={logoAlt ?? company}
            width={60}
            height={60}
            sizes={EXPERIENCE_LOGO_IMAGE_SIZES}
          />
          {logoDark && (
            <Image
              className={styles.logoDark}
              src={logoDark}
              alt=""
              width={60}
              height={60}
              sizes={EXPERIENCE_LOGO_IMAGE_SIZES}
            />
          )}
        </div>
        <div className={styles.details}>
          <h4>
            {website ? (
              <a href={website} target="_blank" rel="nofollow noopener noreferrer">
                {company}
              </a>
            ) : (
              company
            )}
          </h4>
          <h5 dangerouslySetInnerHTML={{ __html: position }}></h5>
          <div dangerouslySetInnerHTML={{ __html: description }}></div>
          {technologies.length > 0 && (
            <div className={styles.technologies}>
              <strong>Technologies:</strong>
              <div className={`${styles.tech_icons} mv-sm`}>
                {technologies.map((tech) => (
                  <Tag key={tech}>{tech}</Tag>
                ))}
              </div>
            </div>
          )}
          {articles.length > 0 && (
            <div className={`${styles.articles} text-align-left`}>
              <strong>Articles:</strong>
              <ul>
                {articles.map((article) => (
                  <li key={article.slug}>
                    <Link href={`/blog/${article.slug}`}>{article.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 

import Image from 'next/image';
import { EXPERIENCE_LOGO_IMAGE_SIZES } from '@/lib/images/siteSizes';
import Link from 'next/link';
import Tag from '@/components/content/Tag';
import styles from './MyExperience.module.scss';

// Stored descriptions open external links in a new tab; say so to assistive technology.
const NEW_TAB_LINK = /(<a\b[^>]*target="_blank"[^>]*>)([\s\S]*?)<\/a>/g;

function announceNewTabLinks(html: string) {
  return html.replace(NEW_TAB_LINK, `$1$2<span class="${styles.visually_hidden}"> (opens in a new tab)</span></a>`);
}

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
  const current = endDate === 'Present';
  const title = company || position;
  return (
    <div className={styles.experience_block} data-current={current || undefined}>
      <div className={styles.timeline_dot}></div>
      <div className={styles.date_range}>
        <span>{endDate}</span>
        <span>{startDate}</span>
      </div>
      <div className={styles.content}>
        {logo && <div className={styles.logo_container}>
          <Image
            className={logoDark ? styles.logoLight : undefined}
            src={logo}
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
        </div>}
        <div className={styles.details}>
          <h2 className={styles.role_title}>
            {website ? (
              <a href={website} target="_blank" rel="nofollow noopener noreferrer">
                {title}
                <span className={styles.visually_hidden}> (opens in a new tab)</span>
              </a>
            ) : (
              title
            )}
          </h2>
          {company && <p className={styles.position} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(position) }}></p>}
          <div dangerouslySetInnerHTML={{ __html: announceNewTabLinks(description) }}></div>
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

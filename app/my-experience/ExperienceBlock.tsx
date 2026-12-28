import Image from 'next/image';
import { EXPERIENCE_LOGO_IMAGE_SIZES } from '@/lib/images/siteSizes';
import Link from 'next/link';
import styles from './MyExperience.module.scss';

// Stored descriptions open external links in a new tab; say so to assistive technology.
const NEW_TAB_LINK = /(<a\b[^>]*target="_blank"[^>]*>)([\s\S]*?)<\/a>/g;

// Long names such as "Happening/Superbet" may wrap after a slash instead of mid-word.
function withSlashBreaks(text: string) {
  return text.split('/').flatMap((part, index) => (index === 0 ? [part] : ['/', <wbr key={index} />, part]));
}

export function announceNewTabLinks(html: string) {
  return html.replace(NEW_TAB_LINK, `$1$2<span class="${styles.visually_hidden}"> (opens in a new tab)</span></a>`);
}

// The short view shows the first statement of each role description, in the owner's own words.
export function firstStatement(html: string) {
  const first = html.match(/<li>([\s\S]*?)<\/li>/)?.[1] ?? html;
  const text = first
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
  const sentence = text.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] ?? text;
  return sentence.length > 240 ? `${sentence.slice(0, 237).replace(/\s\S*$/, '')}…` : sentence;
}

// Each role shows its first articles so the work, not the reading list, leads; the rest are on the blog.
const FEATURED_ARTICLES = 2;

// A stable anchor for each role, so a link can point at it.
export function roleId({ company, position }: { company: string; position: string }) {
  return (company || position)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

interface ExperienceBlockProps {
  startDate: string;
  endDate: string;
  company: string;
  position: string;
  description: string;
  website?: string;
  href?: string;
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
  href,
  logo,
  logoDark,
  articles = [],
  technologies = [],
}: ExperienceBlockProps) {
  const current = endDate === 'Present';
  const id = roleId({ company, position });
  const title = withSlashBreaks(company || position);
  const moreArticles = articles.length - FEATURED_ARTICLES;
  return (
    <article className={styles.experience_block} id={id} aria-labelledby={`${id}-title`} data-current={current || undefined}>
      <p className={styles.date_range}>
        <span>{endDate}</span>
        <span className={styles.visually_hidden}> from </span>
        <span>{startDate}</span>
      </p>
      <div className={styles.timeline_dot} aria-hidden="true"></div>
      <div className={styles.details}>
        <div className={styles.role_head}>
          {logo ? (
            <div className={styles.logo_container}>
              <Image
                className={logoDark ? styles.logoLight : undefined}
                src={logo}
                // The role heading beside the logo already names the company.
                alt=""
                width={52}
                height={52}
                sizes={EXPERIENCE_LOGO_IMAGE_SIZES}
              />
              {logoDark && (
                <Image className={styles.logoDark} src={logoDark} alt="" width={52} height={52} sizes={EXPERIENCE_LOGO_IMAGE_SIZES} />
              )}
            </div>
          ) : (
            <div className={`${styles.logo_container} ${styles.logo_empty}`} aria-hidden="true"></div>
          )}
          <div>
            <h3 className={styles.role_title} id={`${id}-title`}>
              {href ? (
                <Link href={href}>{title}</Link>
              ) : website ? (
                <a href={website} target="_blank" rel="nofollow noopener noreferrer">
                  {title}
                  <span className={styles.visually_hidden}> (opens in a new tab)</span>
                </a>
              ) : (
                title
              )}
            </h3>
            {company && <p className={styles.position} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(position) }}></p>}
          </div>
        </div>
        {description && <p className={styles.outcome}>{firstStatement(description)}</p>}
        <div className={styles.full_detail}>
          <div className={styles.description} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(description) }}></div>
          {(technologies.length > 0 || articles.length > 0) && (
            <div className={styles.role_meta}>
              {technologies.length > 0 && (
                <div className={styles.related}>
                  <p className={styles.related_label}>Technologies</p>
                  <p>{technologies.join(', ')}</p>
                </div>
              )}
              {articles.length > 0 && (
                <div className={styles.related}>
                  <p className={styles.related_label}>Articles</p>
                  <ul>
                    {articles.slice(0, FEATURED_ARTICLES).map((article) => (
                      <li key={article.slug}>
                        <Link href={`/blog/${article.slug}`}>{article.title}</Link>
                      </li>
                    ))}
                  </ul>
                  {moreArticles > 0 && (
                    <p className={styles.more_articles}>
                      <Link href="/blog">
                        {moreArticles} more {moreArticles === 1 ? 'article' : 'articles'} on the blog
                      </Link>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

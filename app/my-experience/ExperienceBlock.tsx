import Image from 'next/image';
import { EXPERIENCE_LOGO_IMAGE_SIZES } from '@/lib/images/siteSizes';
import Link from 'next/link';
import Tag from '@/components/content/Tag';
import { getAppearanceById, talkPath } from '@/lib/speaker/appearances';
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
  talks?: string[];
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
  logoAlt,
  articles = [],
  talks = [],
  technologies = [],
}: ExperienceBlockProps) {
  const current = endDate === 'Present';
  const id = roleId({ company, position });
  const title = withSlashBreaks(company || position);
  const relatedTalks = talks.flatMap((talkId) => getAppearanceById(talkId) ?? []);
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
                alt={logoAlt ?? company}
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
          {(technologies.length > 0 || articles.length > 0 || relatedTalks.length > 0) && (
            <div className={styles.role_meta}>
              {technologies.length > 0 && (
                <div className={styles.related}>
                  <p className={styles.related_label}>Technologies</p>
                  <div className={styles.tech_icons}>
                    {technologies.map((tech) => (
                      <Tag key={tech}>{tech}</Tag>
                    ))}
                  </div>
                </div>
              )}
              {articles.length > 0 && (
                <div className={styles.related}>
                  <p className={styles.related_label}>Articles</p>
                  <ul>
                    {articles.map((article) => (
                      <li key={article.slug}>
                        <Link href={`/blog/${article.slug}`}>{article.title}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {relatedTalks.length > 0 && (
                <div className={styles.related}>
                  <p className={styles.related_label}>Talks</p>
                  <ul>
                    {relatedTalks.map((talk) => (
                      <li key={talk.id}>
                        <Link href={talkPath(talk.slug)} prefetch={false}>{talk.title}</Link>
                        {talk.event && <span className={styles.talk_event}>, {talk.event}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

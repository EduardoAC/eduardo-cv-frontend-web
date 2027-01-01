import Image from '@/components/SiteImage';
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

// Roles without curated highlights fall back to the first statement of their own description.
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
  highlights?: string[];
  website?: string;
  href?: string;
  logo?: string;
  logoDark?: string;
  logoAlt?: string;
  technologies?: string[];
}

export default function ExperienceBlock({
  startDate,
  endDate,
  company,
  position,
  description,
  highlights,
  website,
  href,
  logo,
  logoDark,
  technologies = [],
}: ExperienceBlockProps) {
  const current = endDate === 'Present';
  const id = roleId({ company, position });
  const title = withSlashBreaks(company || position);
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
        {/* Short view: the role's highlights. Full view: its whole description. */}
        {highlights?.length ? (
          <ul className={styles.highlights}>
            {highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
          </ul>
        ) : (
          description && <p className={styles.highlights}>{firstStatement(description)}</p>
        )}
        {description && (
          <div className={`${styles.description} ${styles.full_detail}`} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(description) }}></div>
        )}
        {technologies.length > 0 && (
          <p className={styles.technologies}>
            <span className={styles.technologies_label}>Technologies</span> {technologies.join(', ')}
          </p>
        )}
      </div>
    </article>
  );
}

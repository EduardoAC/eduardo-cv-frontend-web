import Image from 'next/image';
import Link from 'next/link';
import Card from '@/components/content/Card';
import Tag from '@/components/content/Tag';
import { formatAppearanceDate, getAppearanceById, talkPath } from '@/lib/speaker/appearances';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import {
  aboutProjectsLink,
  archivedProjects,
  getProjectsBySection,
  projectSections,
  projectsPageActions,
  type ProjectActionLink,
  type ProjectEntry,
  type ProjectStatus,
  writingLinks,
} from './data';
import styles from './ProjectsPage.module.scss';

const PROJECT_MEDIA_SIZES =
  '(min-width: 1400px) 360px, (min-width: 1200px) 30vw, (min-width: 768px) 44vw, 100vw';

const getStatusClassName = (status: ProjectStatus): string => {
  switch (status) {
    case 'Live':
      return styles.statusTagLive;
    case 'OSS':
      return styles.statusTagOss;
    case 'In Progress':
      return styles.statusTagInProgress;
    case 'Historic':
      return styles.statusTagHistoric;
    default:
      return '';
  }
};

function ActionLink({
  link,
  primary = false,
}: Readonly<{
  link: ProjectActionLink;
  primary?: boolean;
}>) {
  const className = primary ? `${styles.action} ${styles.primaryAction}` : styles.action;

  if (link.external) {
    return (
      <a className={className} href={link.href} target="_blank" rel="noopener noreferrer">
        {link.label}
      </a>
    );
  }

  return (
    <Link className={className} href={link.href}>
      {link.label}
    </Link>
  );
}

function ProjectCard({
  project,
  compact = false,
}: Readonly<{
  project: ProjectEntry;
  compact?: boolean;
}>) {
  const talk = project.relatedTalkId && getAppearanceById(project.relatedTalkId);
  const cardClassName = [styles.projectCard, compact ? styles.compactCard : ''].filter(Boolean).join(' ');
  const actions = [project.primaryCta, project.secondaryCta].filter(
    (link): link is ProjectActionLink => Boolean(link),
  );

  return (
    <Card id={project.slug} className={cardClassName} data-tier={project.tier}>
      <div className={styles.cardMeta}>
        <Tag className={styles.typeTag}>{project.typeLabel}</Tag>
        <Tag className={getStatusClassName(project.status)}>{project.status}</Tag>
      </div>

      <div className={styles.mediaFrame} aria-hidden={project.image ? undefined : true}>
        {project.image ? (
          <Image
            src={project.image.src}
            alt={project.image.alt}
            width={1280}
            height={720}
            sizes={PROJECT_MEDIA_SIZES}
            className={styles.cardImage}
          />
        ) : (
          <div className={styles.placeholderMedia}>
            <div className={styles.placeholderInner}>
              <span className={styles.placeholderLabel}>{project.typeLabel}</span>
              <span className={styles.placeholderTitle}>{project.title}</span>
            </div>
          </div>
        )}
      </div>

      <div className={styles.cardBody}>
        <h3 className={styles.cardTitle}>{project.title}</h3>
        <p className={styles.cardSummary}>{project.summary}</p>
        {talk && <p className={styles.cardSummary}>
          {talk.status === 'upcoming'
            ? `I’ll present the demo at ${talk.event} on ${formatAppearanceDate(talk)} in`
            : `I shared the workflow at ${talk.event} in`}{' '}
          <Link href={talkPath(talk.slug)} prefetch={false}>{talk.title}</Link>.
        </p>}
        <div className={styles.techList} aria-label={`${project.title} technologies`}>
          {project.techTags.map((tag) => (
            <Tag key={`${project.slug}-${tag}`}>
              {tag}
            </Tag>
          ))}
        </div>
      </div>

      {actions.length ? (
        <div className={styles.actions}>
          {actions.map((action, index) => (
            <ActionLink
              key={`${project.slug}-${action.label}`}
              link={action}
              primary={index === 0}
            />
          ))}
        </div>
      ) : null}
    </Card>
  );
}
const projectsHeroImage = '/images/projects/eduardo-aparicio-cardenes-projects-hero-image.webp'

export default function ProjectsPage() {
  const heroActions = projectsPageActions.hero;
  const finalActions = projectsPageActions.final;

  return (
    <main className={styles.page}>
      <section className={styles.heroSection} aria-labelledby="projects-title">
        <div className={styles.heroLayout}>
          <div className={styles.heroContent}>
            <p className={styles.eyebrow}>Curated engineering work</p>
            <h1 id="projects-title" className={styles.title}>
              Projects, Open Source and Hackathons
            </h1>
            <p className={styles.subtitle}>
              A curated collection of the products, tools, experiments, and ventures that shaped my journey as a
              frontend engineer, platform builder, and creator.
            </p>
            <p className={styles.lead}>
              From contract-driven API generation to browser tooling, technical content platforms, and hackathon
              products, this page brings together the work that best represents how I think, build, and ship.
            </p>

            <div className={styles.heroActions}>
              {heroActions.map((action, index) => (
                <ActionLink
                  key={action.label}
                  link={action}
                  primary={index === 0}
                />
              ))}
            </div>
          </div>

          <figure className={styles.introPhoto}>
            <Image
              src={projectsHeroImage}
              preload
              {...getSiteImageDimensions(projectsHeroImage, {
                width: 720,
                height: 405,
              })}
              sizes="(min-width: 77rem) 35rem, (min-width: 64rem) calc(48vw - 1.92rem), (min-width: 39rem) 35rem, (min-width: 22.5rem) 90vw, calc(100vw - 2.25rem)"
              alt="AI-assisted illustration of Eduardo Aparicio Cardenes working on holographic representations of GenX API and Software Factory"
            />
            <figcaption>
              From ideas to working software
            </figcaption>
          </figure>
        </div>

        <div className={styles.heroRail}>
          <p className={styles.jumpNavIntro}>Browse the curated collections:</p>

          <nav className={styles.jumpNav} aria-label="Projects section navigation">
            <ul className={styles.jumpNavList}>
              {projectSections.map((section) => (
                <li key={section.id}>
                  <a className={styles.jumpNavLink} href={`#${section.id}`}>
                    {section.navLabel}
                  </a>
                </li>
              ))}
              <li>
                <a className={styles.jumpNavLink} href="#writing-and-talks">
                  Writing and Talks
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </section>

      {projectSections.map((section) => {
        const projects = getProjectsBySection(section.id);
        const gridClassName =
          section.id === 'featured'
            ? styles.featuredGrid
            : section.id === 'open-source'
              ? styles.supportingGrid
              : section.id === 'hackathons'
                ? styles.hackathonGrid
                : styles.venturesGrid;
        const isCompactSection = section.id !== 'featured';

        return (
          <section key={section.id} id={section.id} className={styles.section} aria-labelledby={`${section.id}-title`}>
            <div className={styles.sectionHeader}>
              <h2 id={`${section.id}-title`} className={styles.sectionTitle}>
                {section.title}
              </h2>
              <p className={styles.sectionIntro}>
                {section.intro}
                {section.id === 'ventures' ? (
                  <>
                    {' '}
                    For the broader journey behind this work, visit the{' '}
                    <Link href={aboutProjectsLink}>
                      about page
                    </Link>
                    .
                  </>
                ) : null}
              </p>
            </div>

            <ul className={`${styles.grid} ${gridClassName}`}>
              {projects.map((project) => (
                <li key={project.slug}>
                  <ProjectCard project={project} compact={isCompactSection} />
                </li>
              ))}
            </ul>

            {section.id === 'hackathons' ? (
              <aside className={styles.archivedStrip} aria-labelledby="archived-projects-title">
                <h3 id="archived-projects-title" className={styles.archivedTitle}>
                  Selected experiments and workshops
                </h3>
                <p className={styles.archivedBody}>
                  Selected experiments, workshops, and architecture explorations across frontend, tooling, browser
                  extensions, and developer experience.
                </p>
                <ul className={styles.archivedList}>
                  {archivedProjects.map((project) => (
                    <li key={project.slug}>
                      <Tag>{project.title}</Tag>
                    </li>
                  ))}
                </ul>
                <div className={styles.archivedActions}>
                  <ActionLink link={projectsPageActions.archived} primary />
                </div>
              </aside>
            ) : null}
          </section>
        );
      })}

      <section id="writing-and-talks" className={styles.section} aria-labelledby="writing-and-talks-title">
        <div className={styles.sectionHeader}>
          <h2 id="writing-and-talks-title" className={styles.sectionTitle}>
            Writing and talks
          </h2>
          <p className={styles.sectionIntro}>
            Many of these projects connect directly to my technical writing, talks, and broader thinking around
            frontend architecture, testing strategy, API generation, and platform design.
            {' '}<Link href="/speaker?topic=api-contracts#archive" prefetch={false}>Explore my talks on API contracts</Link>.
          </p>
        </div>

        <ul className={`${styles.grid} ${styles.writingGrid}`}>
          {writingLinks.map((link) => (
            <li key={link.href}>
              <Card className={styles.writingCard}>
                <Link className={styles.writingLink} href={link.href}>
                  {link.title}
                </Link>
                <p className={styles.writingDescription}>{link.description}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.ctaSection} aria-labelledby="projects-cta-title">
        <div className={styles.ctaCard}>
          <h2 id="projects-cta-title" className={styles.ctaTitle}>
            Interested in collaborating?
          </h2>
          <p className={styles.ctaBody}>
            If any of these projects resonate with your team, product, or community, feel free to get in touch. I am
            always happy to discuss engineering, architecture, talks, mentoring, and open-source ideas.
          </p>
          <div className={styles.finalActions}>
            {finalActions.map((action, index) => (
              <ActionLink
                key={action.label}
                link={action}
                primary={index === 0}
              />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

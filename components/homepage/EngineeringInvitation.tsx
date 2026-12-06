import Link from 'next/link';
import Card from '@/components/content/Card';
import Container from '../layout/Container';
import styles from './EngineeringInvitation.module.scss';

const profiles = [
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/in/eacardenes',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96C2 21.32 2.69 22 3.55 22h16.9c.86 0 1.55-.68 1.55-1.52V3.52C22 2.68 21.31 2 20.45 2zM7.93 18.74H4.96V9.19h2.97v9.55zM6.45 7.88a1.72 1.72 0 1 1 0-3.44 1.72 1.72 0 0 1 0 3.44zm12.29 10.86h-2.96v-4.65c0-1.11-.02-2.53-1.54-2.53-1.54 0-1.78 1.2-1.78 2.44v4.74H9.5V9.19h2.84v1.31h.04a3.12 3.12 0 0 1 2.81-1.54c3 0 3.55 1.97 3.55 4.53v5.25z" />
      </svg>
    ),
  },
  {
    name: 'GitHub',
    href: 'https://github.com/EduardoAC',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.58 9.58 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
      </svg>
    ),
  },
  {
    name: 'ADPList',
    href: 'https://adplist.org/mentors/eduardo-dev',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="9" cy="7" r="3" />
        <path d="M3 20v-2a6 6 0 0 1 12 0v2" />
        <path d="M16 4a3 3 0 0 1 0 6" />
        <path d="M21 20v-2a6 6 0 0 0-4-5.66" />
      </svg>
    ),
  },
] as const;

export default function EngineeringInvitation() {
  return (
    <section
      className={styles.section}
      aria-labelledby="engineering-invitation-title"
    >
      <Container variant="default" padding="medium">
        <div className={styles.layout}>
          <div className={styles.content}>
            <h2 id="engineering-invitation-title">
              Imagine what we could achieve together.
            </h2>

            <p>
              Great things happen when curious minds come together,
              challenge assumptions and turn ideas into reality.
            </p>

            <p>
              Whether we build something ambitious, share knowledge
              or help others grow, I would love to hear from you.
            </p>

            <Link
              href="/contact"
              prefetch={false}
              className={styles.primaryAction}
            >
              Let&apos;s connect
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className={styles.profiles}>
            <h3 id="engineering-profiles-title">
              Find me elsewhere
            </h3>

            <ul
              className={styles.profileList}
              aria-labelledby="engineering-profiles-title"
            >
              {profiles.map(({ name, href, icon }) => (
                <li key={name}>
                  <Card className={styles.profileSurface}>
                    <a
                      href={href}
                      target='_blank'
                      className={styles.profileLink}
                      rel="me"
                    >
                      <span className={styles.profileIcon}>
                        {icon}
                      </span>

                      <span>{name}</span>

                      <span
                        className={styles.externalIndicator}
                        aria-hidden="true"
                      >
                        ↗
                      </span>
                    </a>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
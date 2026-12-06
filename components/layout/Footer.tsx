import Link from 'next/link'
import { AUTHOR_NAME } from '@/lib/identity'
import Container from './Container'
import { AnalyticsPreference } from './AnalyticsPreference'

interface FooterLink {
  href: string
  label: string
  external?: boolean
}

interface FooterSection {
  title: string
  links: FooterLink[]
}

interface FooterProps {
  sections?: FooterSection[]
  copyrightText?: string
}

const defaultSections: FooterSection[] = [
  {
    title: 'Engineering',
    links: [
      {
        href: '/about',
        label: 'About me'
      },
      {
        href: '/my-experience',
        label: 'Professional experience'
      },
      {
        href: '/profile/v2/frontend',
        label: 'Frontend engineering'
      },
      {
        href: '/software-architect-profile',
        label: 'Software architecture'
      },
      {
        href: '/backend-profile',
        label: 'Backend engineering'
      },
    ]
  },
  {
    title: 'Projects & community',
    links: [
      {
        href: '/blog',
        label: 'Engineering Blog'
      },
      {
        href: '/speaker',
        label: 'Speaking'
      },
      {
        href: '/mentoring',
        label: 'Mentoring'
      },
      {
        href: '/projects',
        label: 'Projects'
      },
      {
        href: '/projects/software-factory',
        label: 'Software Factory'
      },
    ]
  },
  {
    title: 'Connect',
    links: [
      {
        href: '/contact',
        label: 'Contact'
      },
      {
        href: 'https://www.linkedin.com/in/eacardenes',
        label: 'LinkedIn',
        external: true
      },
      {
        href: 'https://github.com/EduardoAC',
        label: 'GitHub',
        external: true
      },
      {
        href: 'https://adplist.org/mentors/eduardo-dev',
        label: 'ADPList',
        external: true
      },
    ]
  }
]

export const Footer = ({
  sections = defaultSections,
  copyrightText = AUTHOR_NAME
}: FooterProps) => {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="footer">
      <Container variant="default" padding="medium">
        <div className="footer-grid">
          <div className="footer-identity">
            <Link
              href="/"
              prefetch={false}
              className="footer-author"
            >
              {AUTHOR_NAME}
            </Link>

            <p className="footer-role">
              Software engineer, speaker and mentor.
            </p>

            <p className="footer-description">
              Building software, sharing knowledge and helping
              engineers grow.
            </p>
          </div>

          <nav
            className="footer-navigation"
            aria-label="Footer navigation"
          >
            {sections.map((section) => (
              <div
                key={section.title}
                className="footer-section"
              >
                <h2 className="footer-heading">
                  {section.title}
                </h2>

                <ul className="footer-links">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      {link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="footer-link"
                          aria-label={`${link.label} (opens in a new tab)`}
                        >
                          {link.label}

                          <span
                            className="footer-external-icon"
                            aria-hidden="true"
                          >
                            ↗
                          </span>
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          prefetch={false}
                          className="footer-link"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </Container>

      <Container
        variant="default"
        padding="medium"
        className="footer-label"
      >
        <div className="footer-bottom">
          <p className="footer-copyright">
            &copy; {currentYear} {copyrightText}
          </p>

          <div className="footer-preferences">
            <AnalyticsPreference />
          </div>
        </div>
      </Container>
    </footer>
  )
}

export type {
  FooterLink,
  FooterSection,
  FooterProps
}
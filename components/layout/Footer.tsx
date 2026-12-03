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
    title: 'Navigation',
    links: [
      { href: '/blog', label: 'Business And Technology blog' },
      { href: '/forum', label: 'The brainstorming forum' },
      { href: '/about', label: 'About me' },
      { href: '/speaker', label: 'Speaking' },
      { href: '/contact', label: 'Contact' },
    ]
  },
  {
    title: 'My background',
    links: [
      { href: '/frontend-profile', label: 'As frontend developer' },
      { href: '/software-architect-profile', label: 'As software architect' },
      { href: '/backend-profile', label: 'As backend developer' },
      { href: '/mentor-profile', label: 'As mentor' },
      { href: '/my-experience', label: 'My work experience' },
      { href: '/projects', label: 'Projects' },
    ]
  },
  {
    title: 'Useful links',
    links: [
      {
        href: 'https://github.com/EduardoAC',
        label: 'Check me out on GitHub',
        external: true
      },
      {
        href: 'http://www.tuocio.org',
        label: 'TuOcio - Event organizer',
        external: true
      },
      {
        href: 'http://www.dreammakerfactory.com',
        label: 'Dream Maker Factory',
        external: true
      },
    ]
  }
]

export const Footer = ({
  sections = defaultSections,
  copyrightText = `${AUTHOR_NAME} - Proyectonline`
}: FooterProps) => {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="footer">
      <Container variant="default" padding="medium">
        <div className="snap-grid">
          {sections.map((section) => (
            <div
              key={section.title}
              className={'snap-col snap-col-md-6 snap-col-lg-4'}
            >
              <h4>{section.title}</h4>
              <ul>
                {section.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="profile-link"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className="profile-link" prefetch={false}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
      <hr />
      <Container variant="default" padding="small" className="footer-label">
        <AnalyticsPreference />
        <p className="center-block">
          &copy; {copyrightText} {currentYear}
        </p>
      </Container>
    </footer>
  )
}

export type { FooterLink, FooterSection, FooterProps }

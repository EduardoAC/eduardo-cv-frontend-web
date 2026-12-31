import type { Metadata } from 'next'
import Link from 'next/link'
import { AUTHOR_NAME } from '@/lib/identity'
import styles from './not-found.module.scss'

export const metadata: Metadata = {
  title: `Page not found | ${AUTHOR_NAME}`,
  description: 'The address does not match a page on this site. Start from the homepage, the blog, talks or projects.',
}

const destinations = [
  { href: '/blog', label: 'Read the blog' },
  { href: '/speaker', label: 'Watch the talks' },
  { href: '/projects', label: 'Browse the projects' },
] as const

export default function NotFound() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Page not found</h1>
      <p className={styles.lead}>
        This address does not match a page here. It may be an old link or a typo in the address.
      </p>
      <div className={styles.actions}>
        <Link href="/" className={styles.homeAction}>
          Go to the homepage
        </Link>
        {destinations.map(({ href, label }) => (
          <Link key={href} href={href} className={styles.secondaryAction}>
            {label}
          </Link>
        ))}
      </div>
    </main>
  )
}

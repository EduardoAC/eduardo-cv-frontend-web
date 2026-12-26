import Link from 'next/link'
import styles from './not-found.module.scss'

export default function NotFound() {
  return (
    <div className="text-center p-xxl">
      <div className="snap-alert snap-alert-danger">
        <h1>404 - Page Not Found</h1>
        <p>Sorry, the page you are looking for does not exist.</p>
      </div>
      <div className="mb-md">
        <Link href="/" className={styles.homeAction}>
          Go back home
        </Link>
      </div>
    </div>
  )
} 
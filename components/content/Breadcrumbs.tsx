import Link from 'next/link';
import styles from './Breadcrumbs.module.scss';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  isVisuallyHidden?: boolean;
}

interface BreadcrumbsProps {
  items: ReadonlyArray<BreadcrumbItem>;
  className?: string;
}

export default function Breadcrumbs({ items, className }: Readonly<BreadcrumbsProps>) {
  if (items.length < 2) {
    return null;
  }

  // The last crumb on screen takes no trailing separator. A visually hidden current page can follow it.
  const lastVisibleIndex = items.reduce((last, item, index) => (item.isVisuallyHidden ? last : index), -1);

  return (
    <nav className={[styles.breadcrumbs, className].filter(Boolean).join(' ')} aria-label="Breadcrumb">
      <ol className={styles['breadcrumbs-list']}>
        {items.map((item, index) => {
          const isCurrentPage = index === items.length - 1 && !item.href;
          const itemClassName = [
            styles['breadcrumbs-item'],
            item.isVisuallyHidden ? styles['breadcrumbs-item-visually-hidden'] : null,
            index === lastVisibleIndex ? styles['breadcrumbs-item-last-visible'] : null,
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <li key={`${item.label}-${index}`} className={itemClassName}>
              {item.href ? (
                <Link className={styles['breadcrumbs-link']} href={item.href}>
                  {item.label}
                </Link>
              ) : (
                <span className={styles['breadcrumbs-current']} aria-current={isCurrentPage ? 'page' : undefined}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

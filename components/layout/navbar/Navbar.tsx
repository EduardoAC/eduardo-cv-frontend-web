'use client';

import Link from 'next/link';
import { AUTHOR_NAME } from '@/lib/identity';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ThemeToggle } from '../theme/ThemeToggle';
import styles from './Navbar.module.css';

const navItems = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/blog', label: 'Blog' },
  { href: '/speaker', label: 'Speaking' },
  { href: '/mentoring', label: 'Mentoring' },
  { href: '/projects', label: 'Projects' },
  { href: '/my-experience', label: 'My Experience' },
  { href: '/contact', label: 'Contact' },
];

export const Navbar = () => {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const followingLink = useRef(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function openMenu() {
    dialog.current?.showModal();
    setIsMenuOpen(true);
  }

  function finishClose() {
    setIsMenuOpen(false);
    if (!followingLink.current) toggle.current?.focus();
    followingLink.current = false;
  }

  const links = (mobile: boolean) => navItems.map(({ href, label }) => {
    const current = pathname === href;
    const inSection = href !== '/' && pathname?.startsWith(href + '/');
    return (
      <li key={href} className={styles.navItem}>
        <Link href={href} prefetch={false} aria-current={current ? 'page' : inSection ? 'location' : undefined}
          className={styles.navLink} onClick={mobile ? () => {
            followingLink.current = true;
            dialog.current?.close();
          } : undefined}>
          {label}
        </Link>
      </li>
    );
  });

  return (
    <header>
      <a href="#main-content" className={styles.skipLink}>Skip to content</a>
      <nav className={styles.navbar} aria-label="Main navigation">
        <Link
          prefetch={false}
          href="/"
          className={styles.navbarBrand}
          aria-label={`${AUTHOR_NAME} homepage`}
        >
          <span className={`${styles.navbarBrandText} hidden-sm`}>{AUTHOR_NAME}</span>
        </Link>
        <div className={styles.navbarDesktopControls}>
          <ul className={styles.navbarNavDesktop}>{links(false)}</ul>
          <ThemeToggle className={styles.desktopThemeToggle} />
        </div>
        <button type="button" ref={toggle} className={styles.navbarToggle}
          onClick={openMenu} aria-label="Open navigation" aria-expanded={isMenuOpen} aria-controls="mobile-navigation">
          <span className={styles.iconBar}></span>
          <span className={styles.iconBar}></span>
          <span className={styles.iconBar}></span>
        </button>
      </nav>
      <dialog ref={dialog} id="mobile-navigation" className={styles.mobileSidebar} aria-label="Site navigation"
        onClose={finishClose} onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}>
        <button type="button" className={styles.mobileSidebarHeader} onClick={() => dialog.current?.close()}>
          <span aria-hidden="true" className={styles.closeIcon}>&times;</span>
          Close navigation
        </button>
        <nav aria-label="Mobile navigation">
          <ul className={styles.mobileSidebarNav}>{links(true)}</ul>
        </nav>
        <div className={styles.mobileThemeSection}>
          <ThemeToggle className={styles.mobileThemeToggle} variant="mobile-row" />
        </div>
      </dialog>
    </header>
  );
};

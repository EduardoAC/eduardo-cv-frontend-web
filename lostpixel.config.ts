import type { CustomProjectConfig } from 'lost-pixel';

export const config: CustomProjectConfig = {
  browserLaunchOptions: {
    chromium: {
      channel: 'chromium',
      headless: true,
    },
  },
  configureBrowser: () => ({
    colorScheme: 'dark',
  }),
  beforeScreenshot: async (page, { shotName }) => {
    await page.evaluate(() => {
      const themePreference = 'dark';
      const root = document.documentElement;

      window.localStorage.setItem('eduardoac-theme-preference', themePreference);
      root.setAttribute('data-theme', themePreference);
      root.classList.add('dark-theme');
      root.classList.remove('light-theme');
      root.style.colorScheme = themePreference;
    });

    // The resume closes on a lazily loaded illustration that a full-page shot never scrolls to, so load
    // every image on that page before the shot.
    if (shotName?.startsWith('my-experience')) {
      await page.evaluate(async () => {
        const images = [...document.images];
        for (const image of images) image.loading = 'eager';
        await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
      });
    }
  },
  pageShots: {
    breakpoints: [375, 768, 1440, 1920],
    pages: [
      { path: '/', name: 'home' },
      { path: '/about', name: 'about' },
      { path: '/contact', name: 'contact' },
      { path: '/projects', name: 'projects' },
      { path: '/resume', name: 'my-experience' },
      { path: '/frontend-profile', name: 'frontend-profile' },
      { path: '/backend-profile', name: 'backend-profile' },
      { path: '/mentor-profile', name: 'mentor-profile' },
      { path: '/software-architect-profile', name: 'software-architect-profile' },
      { path: '/blog', name: 'blog' },
      { path: '/blog/topics/testing-strategy', name: 'blog-topic-testing-strategy' },
      { path: '/blog/topics/frontend-architecture/page/2', name: 'blog-topic-frontend-architecture-page-2' },
      { path: '/blog/testing-payment-flows-with-outside-in-testing-part-2', name: 'blog-payment-testing-part-2' },
      { path: '/forum', name: 'forum' },
      { path: '/projects/how-do-i-build-it', name: 'how-do-i-build-it' },
    ],
    baseUrl: 'http://localhost:3000',
  },
  generateOnly: true,
  failOnDifference: true,
  threshold: 0.30
};

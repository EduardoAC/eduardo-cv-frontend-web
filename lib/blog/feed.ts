import { AUTHOR_NAME } from '../identity';

// Each feed lives under its section. /rss.xml is a temporary (302) redirect to the blog
// feed in public/_redirects, so it can become a site-wide feed later. Importers such as
// DEV must use the blog feed's own URL.
export const BLOG_FEED_PATH = '/blog/rss.xml';
export const BLOG_FEED_TITLE = `${AUTHOR_NAME} Blog`;

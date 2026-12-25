import { AUTHOR_NAME } from '../identity';

// Each feed lives under its section. /rss.xml, /feed(/) and /feed.xml are temporary (302)
// redirects to the blog feed in public/_redirects, so they can point at a site-wide feed
// later. Importers such as DEV must use the blog feed's own URL.
export const BLOG_FEED_PATH = '/blog/rss.xml';
export const BLOG_FEED_TITLE = `${AUTHOR_NAME} Blog`;
// Written by scripts/lib/feed-image.js during the blog manifest step.
export const BLOG_FEED_IMAGE_PATH = '/generated/blog-feed/eduardo-aparicio-cardenes-144.png';
export const BLOG_FEED_IMAGE_SIZE = 144;

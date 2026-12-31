import { AUTHOR_EXPERIENCE, AUTHOR_NAME, AUTHOR_POSITIONING } from '../identity';
import {
  createBlogBreadcrumbItems,
  createBreadcrumbStructuredData,
  createStructuredDataGraph,
} from './breadcrumbs';
import { getAllPosts, type BlogPostMeta } from './markdown';

const DEFAULT_BASE_URL = 'https://eduardoac.dev';

export const BLOG_AUTHOR_NAME = AUTHOR_NAME;
export const BLOG_AUTHOR_SLUG = 'eduardo-aparicio-cardenes';
export const BLOG_AUTHOR_PATH = `/blog/author/${BLOG_AUTHOR_SLUG}`;
export const BLOG_AUTHOR_PERSON_PATH = `${BLOG_AUTHOR_PATH}#person`;

// Person.jobTitle stays the formal role, which the author page lists as a credential and the
// Speaking export verifies; visible author cards show the hero positioning instead.
const BLOG_AUTHOR_JOB_TITLE = 'Senior Frontend Engineer at super.xyz';
const BLOG_AUTHOR_BIO =
  `${AUTHOR_NAME} is a hands-on product engineer with ${AUTHOR_EXPERIENCE}, including Staff and Principal roles. He writes about frontend architecture, testing, web performance and payments, drawing on his work on production platforms and developer tools such as GenX API.`;
const BLOG_AUTHOR_DESCRIPTION =
  `Technical writing by ${AUTHOR_NAME}, a product engineer with Staff and Principal experience in frontend architecture, testing, web performance and payments.`;
const BLOG_AUTHOR_IMAGE_PATH = '/images/profiles/eduardo-aparicio-cardenes-homepage-490px.webp';
const BLOG_AUTHOR_EXTERNAL_PROFILES = [
  {
    label: 'GitHub',
    href: 'https://github.com/EduardoAC',
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/eacardenes',
  },
  {
    label: 'ADPList',
    href: 'https://adplist.org/mentors/eduardo-dev',
  },
] as const;

const BLOG_AUTHOR_TOPIC_LINKS = [
  {
    label: 'Frontend architecture',
    href: '/blog/topics/frontend-architecture',
  },
  {
    label: 'Testing strategy',
    href: '/blog/topics/testing-strategy',
  },
  {
    label: 'Performance and reliability',
    href: '/blog/topics/web-performance-reliability-security',
  },
] as const;
const BLOG_AUTHOR_CREDIBILITY_POINTS = [
  'Senior Frontend Engineer at super.xyz',
  'Former Staff Frontend Engineer at OakNorth',
  'Former Principal Software Engineer at Skimlinks',
  'Creator of GenX API',
  'Speaker and mentor',
] as const;

export interface BlogAuthorLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface BlogAuthorProfile {
  name: string;
  slug: string;
  path: string;
  url: string;
  bio: string;
  description: string;
  jobTitle: string;
  positioning: string;
  image: {
    src: string;
    width: number;
    height: number;
    alt: string;
  };
  proofLinks: BlogAuthorLink[];
  sameAs: string[];
  expertise: string[];
  credibilityPoints: string[];
  ctaLabel: string;
  topicLinks: Array<{
    label: string;
    href: string;
  }>;
}

const normalizeBaseUrl = (baseUrl: string): string => baseUrl.replace(/\/$/, '');

const normalizeAuthorKey = (author: string): string =>
  author
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');

const PRIMARY_AUTHOR_KEY = normalizeAuthorKey(BLOG_AUTHOR_NAME);

const toTitleCase = (author: string): string =>
  author
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');

export const isPrimaryBlogAuthor = (author: string): boolean => normalizeAuthorKey(author) === PRIMARY_AUTHOR_KEY;

export const getCanonicalBlogAuthorName = (author: string): string =>
  isPrimaryBlogAuthor(author) ? BLOG_AUTHOR_NAME : toTitleCase(normalizeAuthorKey(author));

export const getAbsoluteBlogAssetUrl = (assetPath: string, baseUrl: string = DEFAULT_BASE_URL): string =>
  assetPath.startsWith('http') ? assetPath : `${normalizeBaseUrl(baseUrl)}${assetPath}`;

export const getBlogPostUrl = (slug: string, baseUrl: string = DEFAULT_BASE_URL): string =>
  `${normalizeBaseUrl(baseUrl)}/blog/${slug}`;

export const getBlogAuthorUrl = (baseUrl: string = DEFAULT_BASE_URL): string =>
  `${normalizeBaseUrl(baseUrl)}${BLOG_AUTHOR_PATH}`;

export const getBlogAuthor = (baseUrl: string = DEFAULT_BASE_URL): BlogAuthorProfile => ({
  name: BLOG_AUTHOR_NAME,
  slug: BLOG_AUTHOR_SLUG,
  path: BLOG_AUTHOR_PATH,
  url: getBlogAuthorUrl(baseUrl),
  bio: BLOG_AUTHOR_BIO,
  description: BLOG_AUTHOR_DESCRIPTION,
  jobTitle: BLOG_AUTHOR_JOB_TITLE,
  positioning: AUTHOR_POSITIONING,
  image: {
    src: BLOG_AUTHOR_IMAGE_PATH,
    width: 490,
    height: 490,
    alt: `Portrait of ${BLOG_AUTHOR_NAME}`,
  },
  proofLinks: BLOG_AUTHOR_EXTERNAL_PROFILES.map((profile) => ({
    ...profile,
    external: true,
  })),
  sameAs: BLOG_AUTHOR_EXTERNAL_PROFILES.map(({ href }) => href),
  expertise: [
    'Software engineering',
    'Frontend architecture',
    'Product engineering',
    'Testing strategy',
    'Web performance',
    'Payment systems',
    'Developer tooling',
    'Developer experience',
    'Continuous delivery',
    'Cloud infrastructure',
    'AI-assisted software engineering',
  ],
  credibilityPoints: [...BLOG_AUTHOR_CREDIBILITY_POINTS],
  ctaLabel: 'Read the full author profile',
  topicLinks: BLOG_AUTHOR_TOPIC_LINKS.map((link) => ({ ...link })),
});

export const getBlogAuthorPerson = (baseUrl: string = DEFAULT_BASE_URL) => {
  const author = getBlogAuthor(baseUrl);
  return {
    '@type': 'Person',
    '@id': getAbsoluteBlogAssetUrl(BLOG_AUTHOR_PERSON_PATH, baseUrl),
    name: author.name,
    url: author.url,
    image: getAbsoluteBlogAssetUrl(author.image.src, baseUrl),
    sameAs: author.sameAs,
    description: author.bio,
    jobTitle: author.jobTitle,
    knowsAbout: author.expertise,
  };
};

export const getBlogAuthorStructuredData = (baseUrl: string = DEFAULT_BASE_URL) => {
  const author = getBlogAuthor(baseUrl);
  const breadcrumbs = createBlogBreadcrumbItems([
    {
      label: author.name,
    },
  ]);

  const profilePage = {
    '@type': 'ProfilePage',
    '@id': `${author.url}#profile`,
    url: author.url,
    name: `Blog author | ${author.name}`,
    description: author.description,
    mainEntity: getBlogAuthorPerson(baseUrl),
  };

  return createStructuredDataGraph([
    profilePage,
    createBreadcrumbStructuredData(breadcrumbs, BLOG_AUTHOR_PATH, baseUrl),
  ]);
};

export const getPostsByPrimaryBlogAuthor = (): BlogPostMeta[] =>
  getAllPosts().filter((post) => isPrimaryBlogAuthor(post.author));

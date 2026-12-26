import { MetadataRoute } from 'next';
import { details, talkPath } from '@/lib/speaker/appearances';
import { getTalkCover } from '@/lib/speaker/resources';
import { entities, entityKinds, entityPath, executionPath, factoryPath, improvementLink, improvements, observations } from '@/lib/factory/evolution';
import { promptExecutions } from '@/lib/factory/prompt-records';
import { learningArticles, learningPath } from '@/content/factory/learning';
import { BLOG_AUTHOR_PATH } from '@/lib/blog/author';
import { getAllPosts } from '@/lib/blog/markdown';
import {
  buildBlogArchivePath,
  buildTagArchivePath,
  getBlogArchivePageNumbers,
  getMeaningfulTagArchiveSummaries,
} from '@/lib/blog/archive';
import { buildTopicPath, getBlogTopicSummaries } from '@/lib/blog/topics';

export const dynamic = 'force-static';

const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');

const staticRoutes: Array<{
  path: string;
  priority: number;
}> = [
  { path: '', priority: 1 },
  { path: '/about', priority: 0.8 },
  { path: '/speaker', priority: 0.7 },
  { path: '/projects', priority: 0.8 },
  { path: '/my-experience', priority: 0.8 },
  { path: '/contact', priority: 0.8 },
  { path: '/profile/v2/frontend', priority: 0.7 },
  { path: '/software-architect-profile', priority: 0.7 },
  { path: '/backend-profile', priority: 0.7 },
  { path: '/mentoring', priority: 0.7 },
  { path: '/projects/how-do-i-build-it', priority: 0.6 },
  { path: '/projects/software-factory', priority: 0.7 },
  { path: '/projects/prerender-spa-without-nuxt-nextjs', priority: 0.7 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = staticRoutes.map(({ path, priority }) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: 'monthly' as const,
    priority,
  }));

  const blogPosts = getAllPosts();
  const authorPages = [
    {
      url: `${baseUrl}${BLOG_AUTHOR_PATH}`,
      lastModified: new Date(blogPosts[0]?.date ?? Date.now()),
      changeFrequency: 'monthly' as const,
      priority: 0.65,
    },
  ];
  const blogArchivePages = getBlogArchivePageNumbers().map((pageNumber) => ({
    url: `${baseUrl}${buildBlogArchivePath(pageNumber)}`,
    lastModified: new Date(blogPosts[0]?.date ?? Date.now()),
    changeFrequency: 'weekly' as const,
    priority: pageNumber === 1 ? 0.6 : 0.5,
  }));

  const topicPages = getBlogTopicSummaries().flatMap((topic) =>
    Array.from({ length: topic.totalPages }, (_, index) => {
      const pageNumber = index + 1;

      return {
        url: `${baseUrl}${buildTopicPath(topic.slug, pageNumber)}`,
        lastModified: new Date(topic.latestPostDate ?? blogPosts[0]?.date ?? Date.now()),
        changeFrequency: 'weekly' as const,
        priority: pageNumber === 1 ? 0.55 : 0.45,
      };
    }),
  );

  const tagArchives = getMeaningfulTagArchiveSummaries().flatMap((tagArchive) =>
    Array.from({ length: tagArchive.totalPages }, (_, index) => {
      const pageNumber = index + 1;

      return {
        url: `${baseUrl}${buildTagArchivePath(tagArchive.slug, pageNumber)}`,
        lastModified: new Date(tagArchive.latestPostDate ?? blogPosts[0]?.date ?? Date.now()),
        changeFrequency: 'weekly' as const,
        priority: pageNumber === 1 ? 0.5 : 0.4,
      };
    }),
  );

  const articlePages = blogPosts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  const factoryPages = [
    factoryPath + '/analytics', factoryPath + '/learning', factoryPath + '/improvements',
    ...entityKinds.map((kind) => entityPath(kind)),
    ...entities.map((entity) => entityPath(entity.kind, entity.slug)),
    ...[...promptExecutions, ...observations].map(({ id }) => executionPath(id)),
    ...improvements.map(({ slug }) => improvementLink(slug)),
  ].map((path) => ({ url: baseUrl + path, priority: 0.6 }));

  const factoryLearningPages = learningArticles.map(({ slug }) => ({
    url: `${baseUrl}${learningPath(slug)}`,
    priority: 0.6,
  }));

  const talkPages = details.map((talk) => {
    const { slug, deck } = talk;
    const imagePaths = new Set(deck?.slides.map(({ preview }) => preview.src));
    const cover = getTalkCover(talk);
    if (cover) imagePaths.add(cover.src);
    return {
      url: `${baseUrl}${talkPath(slug)}`,
      images: Array.from(imagePaths, (path) => `${baseUrl}${path}`),
    };
  });

  return [...pages, ...talkPages, ...authorPages, ...blogArchivePages, ...topicPages, ...tagArchives, ...articlePages, ...factoryPages, ...factoryLearningPages];
}

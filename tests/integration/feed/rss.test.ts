import { expect, test } from 'vitest'
import { buildRss, toFeedHtml } from '@/lib/blog/rss'

const postUrl = 'https://eduardoac.dev/blog/sample-post'
const feedHtml = (
  html: string,
  diagramImage?: (key: string) => string | undefined,
) => toFeedHtml(html, { postUrl, postTitle: 'Sample post', diagramImage })

test('makes links and images absolute and drops responsive attributes', () => {
  const html = feedHtml(
    '<p><a href="/blog/other" class="snap-link">Other</a> <a href="#setup">Setup</a></p>' +
      '<img src="/generated/a-1200.webp" srcset="/generated/a-720.webp 720w" sizes="100vw" style="width:1px" alt="A">',
  )

  expect(html).toContain('href="https://eduardoac.dev/blog/other"')
  expect(html).toContain('href="https://eduardoac.dev/blog/sample-post#setup"')
  expect(html).toContain('src="https://eduardoac.dev/generated/a-1200.webp"')
  expect(html).not.toMatch(/srcset|sizes=|style=|class=/)
})

test('keeps the light copy of a themed image only', () => {
  const html = feedHtml(
    '<span class="snap-blog-themed-image"><img src="/light.webp" class="snap-blog-image-theme-light" alt="L">' +
      '<img src="/dark.webp" class="snap-blog-image-theme-dark" alt="D"></span>',
  )

  expect(html).toContain('light.webp')
  expect(html).not.toContain('dark.webp')
})

test('keeps the wide copy of a narrow image only, without its Expand button', () => {
  const html = feedHtml(
    '<span class="snap-blog-narrow-image"><img src="/wide.webp" class="snap-blog-image-layout-wide" alt="W">' +
      '<img src="/wide-narrow.webp" class="snap-blog-image-layout-narrow" alt="N">' +
      '<button type="button" class="snap-blog-image-expand" aria-label="Expand figure" data-expand-src="/wide.webp" data-expand-width="2600" data-expand-height="1400">' +
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 4h6v6"/></svg></button></span>',
  )

  expect(html).toContain('wide.webp')
  expect(html).not.toContain('wide-narrow.webp')
  expect(html).not.toMatch(/Expand|data-expand|<svg/)
})

test('turns highlighted code into plain code and keeps a gist file name', () => {
  const block = (label: string) =>
    `<div class="snap-code-block"><div class="snap-code-header"><span class="snap-code-lang">${label}</span>` +
    '<button class="snap-code-copy" type="button">Copy</button></div>' +
    '<pre tabindex="0"><code class="language-typescript"><span class="token keyword">const</span> a <span class="token operator">=</span> 1 > 0</code></pre></div>'

  const gist = feedHtml(block('handler.ts'))
  expect(gist).toContain('<p><code>handler.ts</code></p>')
  expect(gist).toContain(
    '<pre><code class="language-typescript">const a = 1 > 0</code></pre>',
  )
  expect(gist).not.toMatch(/<button|<span/)

  expect(feedHtml(block('typescript'))).not.toContain(
    '<p><code>typescript</code></p>',
  )
})

test('replaces a Mermaid diagram with its PNG copy, or a link when there is none', () => {
  const diagram =
    '<figure class="snap-mermaid" data-mermaid-diagram data-mermaid-key="abc123"><pre class="snap-mermaid-source" hidden><code>flowchart TD</code></pre>' +
    '<div class="snap-mermaid-rendered"><svg><style>#x{}</style><text>A</text></svg></div></figure>'

  const withImage = feedHtml(
    diagram,
    (key) => `/generated/blog-diagrams/${key}.png`,
  )
  expect(withImage).toBe(
    '<figure><img src="https://eduardoac.dev/generated/blog-diagrams/abc123.png" alt="Diagram from the article “Sample post”"></figure>',
  )

  const withoutImage = feedHtml(diagram, () => undefined)
  expect(withoutImage).toBe(
    `<p><a href="${postUrl}">View this diagram in the original article.</a></p>`,
  )
})

test('describes a diagram image with its description, then its title', () => {
  const figure = (inner: string) =>
    '<figure class="snap-mermaid" data-mermaid-diagram data-mermaid-key="abc123">' +
    `<div class="snap-mermaid-rendered"><svg>${inner}<text>A</text></svg></div></figure>`
  const toPng = (key: string) => `/generated/blog-diagrams/${key}.png`

  expect(
    feedHtml(
      figure('<title>Rollout</title><desc>Prepare,\n    then expand.</desc>'),
      toPng,
    ),
  ).toContain('alt="Prepare, then expand."')
  expect(feedHtml(figure('<title>Rollout</title>'), toPng)).toContain(
    'alt="Rollout"',
  )
})

test('builds an RSS item whose link and guid are the canonical URL', () => {
  const xml = buildRss([
    {
      slug: 'older',
      title: 'Older',
      description: 'Old',
      publishedAt: '2026-01-01',
      html: '<p>Old</p>',
    },
    {
      slug: 'newer',
      title: 'Tips & <tricks>',
      description: 'New',
      publishedAt: '2026-12-23',
      tags: ['Careers', 'CV'],
      html: '<p>Text with ]]> inside</p>',
    },
  ])

  expect(xml.indexOf('/blog/newer')).toBeLessThan(xml.indexOf('/blog/older'))
  expect(xml).toContain('<title>Eduardo Aparicio Cardenes Blog</title>')
  expect(xml).toContain(
    '<url>https://eduardoac.dev/generated/blog-feed/eduardo-aparicio-cardenes-144.png</url>',
  )
  expect(
    xml.match(/<dc:creator>Eduardo Aparicio Cardenes<\/dc:creator>/g),
  ).toHaveLength(2)
  expect(xml).toContain(
    '<atom:link href="https://eduardoac.dev/blog/rss.xml" rel="self"',
  )
  expect(xml).toContain('<title>Tips &amp; &lt;tricks&gt;</title>')
  expect(xml).toContain('<link>https://eduardoac.dev/blog/newer</link>')
  expect(xml).toContain(
    '<guid isPermaLink="true">https://eduardoac.dev/blog/newer</guid>',
  )
  expect(xml).toContain('<pubDate>Wed, 23 Dec 2026 17:00:00 GMT</pubDate>')
  expect(xml).toContain(
    '<category>Careers</category>\n      <category>CV</category>',
  )
  expect(xml).toContain('<![CDATA[<p>Text with ]]]]><![CDATA[> inside</p>]]>')
  expect(xml).toContain(
    '<lastBuildDate>Wed, 23 Dec 2026 17:00:00 GMT</lastBuildDate>',
  )
})

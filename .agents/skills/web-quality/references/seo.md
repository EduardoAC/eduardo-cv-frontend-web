# Technical SEO

For speaking, run `npm run speaker:verify -- --json` against the real static export. Use `--inventory` to capture metadata, sitemap, links and schema evidence. Use `--base-ref <reviewed-ref>` for compatibility and `--previous-redirects <old-export/_redirects>` when the hosting rules changed. See the [publishing contract](../../../../docs/speaker-quality-contract.md).

Fetch the production-mode local response and inspect status, redirect chain, canonical, title and robots directives. Check server-delivered HTML when possible as well as rendered metadata. Keep canonical, sitemap and internal links consistent with index intent. Verify robots.txt, structured data and social tags only when affected. Review metadata against visible content. Record the affected routes and actual values without making ranking claims. [Google Search Central](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)

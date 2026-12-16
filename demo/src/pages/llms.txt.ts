import type { APIRoute } from "astro";

const body = `# Satteri Links

> Build-time link plugins for Sätteri and Astro 7’s default Markdown/MDX pipeline: Open Graph link preview cards, inline link mentions, accessible heading permalinks, and a framework-independent link metadata/image resolver. Zero client-side JavaScript.

## Packages

- [satteri-link-card](https://satteri-links.hamazaki.me/link-card/): Sätteri HAST plugin that converts standalone HTTP(S) URLs in root-level paragraphs into Open Graph preview cards (replaces \`remark-link-card\` / \`remark-link-card-plus\` in Astro 7).
- [satteri-link-mention](https://satteri-links.hamazaki.me/link-mention/): Sätteri HAST plugin that converts empty Markdown links (\`[](https://...)\`) into inline mentions with favicon, site name, and page title.
- [satteri-heading-link](https://satteri-links.hamazaki.me/heading-link/): Sätteri HAST plugin that adds accessible, keyboard-operable sibling permalinks beside headings with existing IDs (replaces \`rehype-autolink-headings\` in Astro 7).
- [@itoshinji/link-preview](https://satteri-links.hamazaki.me/link-preview/): Framework-independent Node.js 22+ metadata and image resolver with concurrency queues, non-UTF-8 \`Content-Type\` charset decoding, and \`staleOnError\` metadata caching.

## Full Reference & Source

- [Complete single-file LLM reference](https://satteri-links.hamazaki.me/llms-full.txt): Copy-pasteable Astro 7 configuration, all options, CSS classes, and \`astro:assets\` / CDN image optimization recipes.
- [GitHub monorepo](https://github.com/ItoShimeji/satteri-links): Source code, issues, and release workflow (MIT License).
`;

export const GET: APIRoute = () =>
  new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
    },
  });

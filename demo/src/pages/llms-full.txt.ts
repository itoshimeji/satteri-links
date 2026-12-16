import type { APIRoute } from "astro";

const body = `# Satteri Links — Complete LLM & Developer Reference

> Build-time link plugins for Sätteri and Astro 7’s default Markdown/MDX pipeline. All packages require Node.js >= 22.0.0, run strictly at build time with zero client-side JavaScript, and emit semantic HTML class names without injecting CSS.

- Site: https://satteri-links.hamazaki.me/
- Index: https://satteri-links.hamazaki.me/llms.txt
- Repository: https://github.com/ItoShimeji/satteri-links
- License: MIT

---

## 1. Quick Decision & Astro 7 Migration Map

Astro 7 uses Sätteri (\`@astrojs/markdown-satteri\`) instead of Unified (\`remark\` / \`rehype\`) as its default Markdown and MDX pipeline.

| Goal | Unified equivalent | Satteri Links package | Markdown syntax |
| --- | --- | --- | --- |
| Standalone URL preview card | \`remark-link-card\`, \`remark-link-card-plus\` | \`satteri-link-card\` | Standalone \`https://...\` in a root-level paragraph |
| Inline rich link mention | Custom remark plugin | \`satteri-link-mention\` | Empty link \`[](https://...)\` anywhere inline |
| Accessible heading permalinks | \`rehype-autolink-headings\` | \`satteri-heading-link\` | Standard \`## Heading\` (after heading-ID plugin) |
| Custom framework OGP fetcher | \`open-graph-scraper\` | \`@itoshinji/link-preview\` | Programmatic Node.js API |

---

## 2. Complete Astro 7 Combined Setup

Install the Astro Sätteri processor alongside the plugins you need:

\`\`\`sh
pnpm add @astrojs/markdown-satteri astro satteri satteri-link-card satteri-link-mention satteri-heading-link
\`\`\`

Configure \`astro.config.mjs\`:

\`\`\`js
import { satteri, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";
import { satteriHeadingLink } from "satteri-heading-link";
import { satteriLinkCard } from "satteri-link-card";
import { satteriLinkMention } from "satteri-link-mention";

export default defineConfig({
  markdown: {
    processor: satteri({
      hastPlugins: [
        // IMPORTANT: Register Astro's heading-ID plugin BEFORE satteriHeadingLink()
        // so IDs exist when heading links run and match Astro's getHeadings().
        satteriHeadingIdsPlugin(),
        satteriHeadingLink(),
        satteriLinkCard(),
        satteriLinkMention(),
      ],
    }),
  },
});
\`\`\`

Import the optional CSS presets once in your shared Astro layout (or omit them and write custom CSS against the stable class names):

\`\`\`astro
---
import "satteri-heading-link/preset.css";
import "satteri-link-card/preset.css";
import "satteri-link-mention/preset.css";
---
\`\`\`

---

## 3. Package Reference: \`satteri-link-card\`

### Conversion Rules
- Converts **only** a standalone \`http:\` or \`https:\` URL that is the sole content of a root-level paragraph.
- Leaves authored links (\`[label](url)\`, including \`[url](url)\`), inline URLs with surrounding text, multiple URLs in one paragraph, nested URLs inside lists/blockquotes, and URLs matching \`ignoreExtensions\` unchanged.
- Fail-soft: if metadata cannot be fetched (and no cached entry exists), the original link remains unchanged.

### Options (\`SatteriLinkCardOptions\`)
- \`thumbnail\`: \`false | { position?: "left" | "right" }\` (default: \`{ position: "right" }\`)
- \`favicon\`: \`false\` to disable (enabled by default)
- \`shortenUrl\`: \`boolean\` (default: \`true\`, displays \`url.hostname\`; \`false\` displays \`url.href\`)
- \`ignoreExtensions\`: \`string[]\` (default: \`[]\`, case-insensitive dot-prefixed extensions such as \`[".pdf", ".mp4"]\`)
- \`openInNewTab\`: \`boolean\` (default: \`true\`, adds \`target="_blank"\` and \`rel="noopener noreferrer"\`)
- \`transformMetadata\`: \`(metadata, url) => LinkMetadata | Promise<LinkMetadata>\` (cannot alter card destination \`url\`; failures fall back to fetched metadata)
- \`transformImage\`: \`({ src, kind, metadata, url }) => ResolvedImage | string | undefined | Promise<...>\` (\`kind\` is \`"thumbnail" | "favicon"\`; returns \`{ src, srcset?, sizes?, width?, height? }\`)
- \`metadataCache\`: \`false | { directory?: string; maxAge?: number | false; staleOnError?: boolean }\` (default directory: \`".cache/satteri-link-card"\`, \`maxAge\`: 30 days, \`staleOnError\`: \`true\`)
- \`imageCache\`: \`boolean | { store?: ImageCacheStore; maxImageBytes?: number }\` (default: \`false\`; \`true\` writes under \`public/satteri-link-card/\` served from \`/satteri-link-card/\`; \`maxImageBytes\` defaults to 5 MiB; \`createFileSystemImageCacheStore\` is re-exported from \`satteri-link-card\`)
- \`maxConcurrentRequests\`: \`number\` (default: \`64\`)
- \`maxConcurrentRequestsPerHost\`: \`number\` (default: \`4\`)
- \`fetch\`: \`typeof globalThis.fetch\` (default: \`globalThis.fetch\`)

### Generated HTML & Stable CSS Classes
Both thumbnail and favicon \`<img>\` elements include \`alt=""\`, \`decoding="async"\`, and \`loading="lazy"\`.
- \`a.satteri-link-card\`
- \`span.satteri-link-card__body\`
- \`span.satteri-link-card__title\`
- \`span.satteri-link-card__description\`
- \`span.satteri-link-card__meta\`
- \`img.satteri-link-card__favicon\`
- \`span.satteri-link-card__host\`
- \`span.satteri-link-card__media\`
- \`img.satteri-link-card__image\`

### Image Optimization Recipes (Zero Native Codecs in Library)
\`satteri-link-card\` never decodes or re-encodes image binaries itself, avoiding native image-parser vulnerabilities. Choose either pattern:

#### Pattern A: Astro \`astro:assets\` (\`createAstroImageTransformer\` + \`rewriteLinkCardImages\`)
In Astro Content Collections, \`hastPlugins\` execute during content-layer sync where \`getImage()\` from \`astro:assets\` is unavailable. Allow remote HTTPS images in \`astro.config.mjs\` (\`image: { remotePatterns: [{ protocol: "https" }] }\` for static builds; restrict \`hostname\` in SSR/hybrid deployments), then post-process Markdown HTML with \`createAstroImageTransformer\` and \`rewriteLinkCardImages\`:

\`\`\`astro
---
import { getImage, inferRemoteSize } from "astro:assets";
import { createAstroImageTransformer, rewriteLinkCardImages } from "satteri-link-card";

const optimizeImage = createAstroImageTransformer({ getImage, inferRemoteSize });
const html = entry.rendered?.html
  ? await rewriteLinkCardImages(entry.rendered.html, optimizeImage)
  : "";
---

<Fragment set:html={html} />
\`\`\`

\`createAstroImageTransformer\` options (all optional except \`getImage\` and \`inferRemoteSize\`): \`format\` (default \`"webp"\`), \`quality\` (default \`90\`), \`thumbnailWidth\` (default \`320\`), \`thumbnailWidths\` (default \`[320, 640, 960]\`; pass \`[]\` to disable \`srcset\`), \`thumbnailSizes\` (default \`"(min-width: 768px) 320px, 50vw"\`), \`faviconWidth\` (default \`32\`). One instance can be shared across both \`rewriteLinkCardImages\` and \`rewriteLinkMentionImages\`. For MDX entries rendered via \`<Content />\`, use \`transformImage\` or \`imageCache\` instead.

#### Pattern B: Build-Time Image CDN (\`transformImage\`)
\`\`\`ts
satteriLinkCard({
  transformImage: ({ src, kind }) =>
    kind === "thumbnail"
      ? {
          src: \`/cdn-cgi/image/width=280,format=auto/\${src}\`,
          srcset: \`/cdn-cgi/image/width=280,format=auto/\${src} 280w, /cdn-cgi/image/width=560,format=auto/\${src} 560w\`,
          sizes: "(min-width: 768px) 256px, 40vw",
          width: 280,
          height: 140,
        }
      : {
          src: \`/cdn-cgi/image/width=32,format=auto/\${src}\`,
          width: 32,
          height: 32,
        },
});
\`\`\`

---

## 4. Package Reference: \`satteri-link-mention\`

### Conversion Rules
- Converts empty \`http:\` / \`https:\` Markdown links (\`[](https://example.com/article)\`) anywhere inline (paragraphs, lists, blockquotes, tables).
- Leaves links with authored text and bare URLs unchanged.

### Options (\`SatteriLinkMentionOptions\`)
- \`mention.favicon\`: \`boolean\` (default: \`true\`)
- \`mention.siteName\`: \`boolean\` (default: \`true\`)
- \`mention.title\`: \`boolean\` (default: \`true\`)
- \`mention.order\`: \`Array<"favicon" | "siteName" | "title">\` (default: \`["favicon", "siteName", "title"]\`; duplicates throw)
- \`openInNewTab\`: \`boolean\` (default: \`true\`)
- \`transformImage\`: \`({ src, kind: "favicon", metadata, url }) => ResolvedImage | string | undefined | Promise<...>\`
- \`metadataCache\`: \`false | { directory?: string; maxAge?: number | false; staleOnError?: boolean }\` (default directory: \`".cache/satteri-link-mention"\`)
- \`imageCache\`: \`boolean | { store?: ImageCacheStore; maxImageBytes?: number }\` (default: \`false\`; \`createFileSystemImageCacheStore\` is re-exported from \`satteri-link-mention\`)
- \`maxConcurrentRequests\`: \`number\` (default: \`64\`), \`maxConcurrentRequestsPerHost\`: \`number\` (default: \`4\`), \`fetch\`: \`typeof globalThis.fetch\`
- Also exports \`createAstroImageTransformer\` and \`rewriteLinkMentionImages(html, callback)\` for Astro \`astro:assets\` post-processing (requires \`image.remotePatterns\` in \`astro.config.mjs\`; one transformer instance can be shared with \`rewriteLinkCardImages\`).

### Stable CSS Classes
- \`a.satteri-link-mention\`
- \`img.satteri-link-mention__favicon\`
- \`span.satteri-link-mention__site-name\`
- \`span.satteri-link-mention__title\`

---

## 5. Package Reference: \`satteri-heading-link\`

### Behavior & Accessibility
- Wraps headings that already have a non-empty \`id\` in a \`div.satteri-heading-link.satteri-heading-link--h{1..6}\` containing the original heading (\`.satteri-heading-link__heading\`) and a sibling \`<a class="satteri-heading-link__link" href="#id">\` permalink.
- Sibling structure avoids nested links inside headings and keeps screen-reader heading navigation clean.
- Default accessible name uses \`aria-labelledby\` pointing at the heading's \`id\`, with \`aria-hidden="true"\` on \`.satteri-heading-link__icon\`.

### Options (\`SatteriHeadingLinkOptions\`)
- \`levels\`: \`Array<1 | 2 | 3 | 4 | 5 | 6>\` (default: \`[1, 2, 3, 4, 5, 6]\`)
- \`placement\`: \`"end" | "start"\` (default: \`"end"\`)
- \`accessibleName\`: \`"heading" | ((heading: { id: string; level: HeadingLevel; text: string }) => string)\` (default: \`"heading"\`)
- \`icon\`: \`string | HastElement | HastElementContent[] | ((heading) => ...) | false\` (default: built-in link SVG; \`false\` lets CSS render \`::before\`)
- \`missingId\`: \`"skip" | "warn" | "error"\` (default: \`"skip"\`)
- Also exports \`defaultHeadingLinkIcon\`.

### Styling & Custom CSS
- Stable classes: \`.satteri-heading-link\`, \`.satteri-heading-link--h1\`..\`.satteri-heading-link--h6\`, \`.satteri-heading-link__heading\`, \`.satteri-heading-link__link\`, \`.satteri-heading-link__icon\`.
- \`satteri-heading-link/preset.css\` styles \`placement: "end"\` only; \`placement: "start"\` requires custom CSS.
- When omitting \`preset.css\`, apply heading font-size/margin/border to \`.satteri-heading-link--h1\`..\`.satteri-heading-link--h6\` and reset \`.satteri-heading-link__heading { display: inline; font: inherit; margin: 0; padding: 0; border: 0; }\` so relative font sizes do not compound.

---

## 6. Package Reference: \`@itoshinji/link-preview\`

### Exports
- \`createMetadataResolver(options?)\`: \`(url: URL) => Promise<LinkMetadata | undefined>\`
- \`createImageResolver(options)\`: \`(source: string) => Promise<string | undefined>\`
- \`createImageAssetResolver(options)\`: \`(source: string, context?: { kind?: "thumbnail" | "favicon" }) => Promise<ResolvedImage | undefined>\`
- \`createLinkPreviewResolvers(options?)\`: shares one \`FetchQueue\` across \`resolveMetadata\`, \`resolveImage\`, and \`resolveImageAsset\`
- \`createFileSystemImageCacheStore({ directory, publicPath })\`: atomic write-and-rename store keyed by SHA-256 URL hash

### Metadata Extraction Details
- Streaming SAX scan bounded by \`maxHtmlBytes\` (default 1 MiB) and \`timeoutMs\` (default 5000 ms, excluding queue wait time).
- Priority order: \`og:title\` -> \`twitter:title\` -> \`<title>\` -> \`hostname\`; \`og:site_name\` -> \`application-name\`; \`og:description\` -> \`twitter:description\` -> \`meta[name="description"]\`; \`og:image\` -> \`og:image:url\` -> \`twitter:image\`; \`link[rel="icon"]\` -> \`shortcut icon\` -> \`apple-touch-icon\` -> \`/favicon.ico\`.
- Decodes non-UTF-8 charsets declared in HTTP \`Content-Type\` headers (e.g. \`Shift_JIS\`, \`EUC-JP\`) via \`TextDecoder\`, falling back to UTF-8 on unrecognized labels.
- Security note: default \`fetch\` does not block private/local IPs; inject a hardened \`fetch\` when resolving untrusted user-supplied URLs.
`;

export const GET: APIRoute = () =>
  new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
    },
  });

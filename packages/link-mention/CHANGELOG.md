# satteri-link-mention

## 0.4.2

### Patch Changes

- 3602471: Tune `createAstroImageTransformer` defaults (`quality: 90`, `thumbnailWidth: 320`, `thumbnailWidths: [320, 640, 960]`, `thumbnailSizes: "(min-width: 768px) 320px, 50vw"`) to keep text-heavy OGP thumbnails crisp on desktop and HiDPI displays while still resizing them to display dimensions.
- Updated dependencies [3602471]
  - @itoshinji/link-preview@0.3.2

## 0.4.1

### Patch Changes

- 8c2779b: Restore lowercase `repository.url` casing (`itoshimeji/satteri-links`) so npm Sigstore provenance verification succeeds.
- Updated dependencies [8c2779b]
  - @itoshinji/link-preview@0.3.1

## 0.4.0

### Minor Changes

- db676e7: Add lazy loading (`loading="lazy"`) to card and mention favicons, responsive `ResolvedImage` attributes (`srcset`, `sizes`, `width`, `height`) with `ImageKind` store context, build-time `transformImage` callbacks, and `parse5`-based HTML rewriting helpers (`rewriteLinkCardImages`, `rewriteLinkMentionImages`, and shared `createAstroImageTransformer`) for Astro `astro:assets` integration without bundling native image codecs.
- dc6f51f: Add `staleOnError` metadata cache fallback (enabled by default), harden metadata cache entry validation and temporary file cleanup, and decode non-UTF-8 HTML encodings declared in HTTP `Content-Type` headers.

### Patch Changes

- 36afef7: Align package manifest metadata (`author`, `homepage`, `keywords`, `sideEffects`, and `./package.json` export) and update `satteriHeadingIdsPlugin()` setup docs to match `@astrojs/markdown-satteri`.
- Updated dependencies [36afef7]
- Updated dependencies [db676e7]
- Updated dependencies [dc6f51f]
  - @itoshinji/link-preview@0.3.0

## 0.3.1

### Patch Changes

- 0b0cdd2: Correct the supported Satteri peer dependency range to include versions 0.10.5 and later.

## 0.3.0

### Minor Changes

- 198531f: Add configurable request concurrency limits to link previews, cards, and mentions.
  By default, each plugin instance shares a budget of 64 active HTTP requests and
  4 requests per initial URL hostname across metadata, thumbnails, and favicons.
  Cache hits and deduplicated requests do not consume slots, and queue time does
  not count toward communication timeouts.

  Expose custom fetch implementations in card and mention options for proxies,
  custom headers, and controlled transports. Link preview consumers can use the
  new shared metadata/image resolver factory and exported concurrency option types.

### Patch Changes

- Updated dependencies [198531f]
  - @itoshinji/link-preview@0.2.0

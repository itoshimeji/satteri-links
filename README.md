# Satteri Links

Build-time link plugins for [Sätteri](https://github.com/bruits/satteri) and **Astro 7’s default Markdown / MDX pipeline**, developed and released from one monorepo.

> [!WARNING]
> This project is experimental. APIs, generated HTML, CSS class names, and
> behavior may change incompatibly between releases.

- **Live demo & documentation:** https://satteri-links.hamazaki.me/
- **LLM documentation index:** https://satteri-links.hamazaki.me/llms.txt (full reference: `/llms-full.txt`)

## 📦 Packages

- 🌌 [`satteri-link-card`](./packages/link-card) turns a standalone URL into a
  metadata-rich link card.
- 💬 [`satteri-link-mention`](./packages/link-mention) turns an empty Markdown
  link into an inline mention.
- 🔗 [`satteri-heading-link`](./packages/heading-link) adds accessible,
  keyboard-operable permalinks beside headings.
- 🔎 [`@itoshinji/link-preview`](./packages/link-preview) resolves link metadata
  and images without depending on Sätteri or Markdown.

Install a feature package if you use Sätteri. Use `@itoshinji/link-preview`
directly when building another integration.

## 👨‍🚀 Astro 7

Sätteri is the default Markdown and MDX pipeline in Astro 7. The feature
packages integrate with Astro through `@astrojs/markdown-satteri`:

- **Link cards & mentions** resolve metadata at build time (zero client JS) and include `transformImage` plus `rewriteLinkCardImages` / `rewriteLinkMentionImages` helpers for `astro:assets` (`getImage()`) or CDN image optimization without bundling native image codecs.
- **Heading links** pair with `satteriHeadingIdsPlugin()` from `@astrojs/markdown-satteri` (register the heading-ID plugin before `satteriHeadingLink()` in `hastPlugins`).

Each package README and the [documentation site](https://satteri-links.hamazaki.me/) include complete Astro configuration and styling instructions.

## 🤝 Issues & Contributing

Bug reports, feature requests, and questions are welcome via [GitHub Issues](https://github.com/itoshimeji/satteri-links/issues). External pull requests are not accepted at this time—see [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## 📄 License

[MIT](./LICENSE)

## Releasing

Maintainers use Changesets release PRs and npm trusted publishing. See
[the release guide](docs/releasing.md) for the workflow and one-time setup.

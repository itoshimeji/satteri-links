---
"@itoshinji/link-preview": patch
"satteri-link-card": patch
"satteri-link-mention": patch
---

Tune `createAstroImageTransformer` defaults (`quality: 90`, `thumbnailWidth: 320`, `thumbnailWidths: [320, 640, 960]`, `thumbnailSizes: "(min-width: 768px) 320px, 50vw"`) to keep text-heavy OGP thumbnails crisp on desktop and HiDPI displays while still resizing them to display dimensions.

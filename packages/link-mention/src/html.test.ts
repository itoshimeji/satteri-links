import { describe, expect, test, vi } from "vite-plus/test";
import { createAstroImageTransformer, rewriteLinkMentionImages } from "./html.ts";

describe("rewriteLinkMentionImages", () => {
  test("rewrites mention favicons and deduplicates identical URLs", async () => {
    const html = [
      '<a class="satteri-link-mention" href="https://example.com/1"><img alt="" class="satteri-link-mention__favicon" src="https://example.com/icon.png?v=1&amp;s=64"></a>',
      '<a class="satteri-link-mention" href="https://example.com/2"><img alt="" class="satteri-link-mention__favicon" src="https://example.com/icon.png?v=1&amp;s=64"></a>',
    ].join("\n");

    const transform = vi.fn(async () => ({
      src: "/_astro/mention-icon.webp",
      width: 32,
      height: 32,
    }));

    const output = await rewriteLinkMentionImages(html, transform);

    expect(transform).toHaveBeenCalledTimes(1);
    expect(transform).toHaveBeenCalledWith({
      src: "https://example.com/icon.png?v=1&s=64",
      kind: "favicon",
    });
    expect(output).toContain('src="/_astro/mention-icon.webp"');
    expect(output).toContain('width="32"');
    expect(output).toContain('loading="lazy"');
  });

  test("createAstroImageTransformer resizes raster favicons and leaves SVG favicons intact", async () => {
    const inferRemoteSize = vi.fn(async () => ({ width: 180, height: 180, format: "png" }));
    const getImage = vi.fn(async () => ({
      src: "/_astro/favicon-32.webp",
      srcSet: { attribute: "" },
    }));
    const transformer = createAstroImageTransformer({ getImage, inferRemoteSize });
    const html = [
      '<img alt="" class="satteri-link-mention__favicon" src="https://example.com/apple-touch-icon.png">',
      '<img alt="" class="satteri-link-mention__favicon" src="https://example.com/favicon.svg">',
    ].join("\n");

    const output = await rewriteLinkMentionImages(html, transformer);

    expect(inferRemoteSize).toHaveBeenCalledTimes(1);
    expect(getImage).toHaveBeenCalledWith({
      src: "https://example.com/apple-touch-icon.png",
      width: 32,
      height: 32,
      format: "webp",
      quality: 90,
    });
    expect(output).toContain('src="/_astro/favicon-32.webp"');
    expect(output).toContain('src="https://example.com/favicon.svg"');
  });

  test("ignores non-mention images and preserves markup when transform returns undefined or rejects", async () => {
    const html = [
      '<img class="satteri-link-card__favicon" src="https://example.com/card-icon.png">',
      '<img class="satteri-link-mention__favicon" src="https://example.com/mention-icon.png">',
    ].join("\n");

    const skipped = await rewriteLinkMentionImages(html, () => undefined);
    expect(skipped).toBe(html);

    const rejected = await rewriteLinkMentionImages(html, async () => {
      throw new Error("boom");
    });
    expect(rejected).toBe(html);
  });
});

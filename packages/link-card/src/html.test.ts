import { describe, expect, test, vi } from "vite-plus/test";
import { createAstroImageTransformer, rewriteLinkCardImages } from "./html.ts";

describe("rewriteLinkCardImages", () => {
  test("rewrites card thumbnails and favicons, decodes entities, and deduplicates calls", async () => {
    const html = [
      '<p><img class="article-photo" src="https://example.com/photo.jpg" alt="a > b"></p>',
      '<a class="satteri-link-card" href="https://example.com/1">',
      '<span class="satteri-link-card__meta"><img alt="" class="satteri-link-card__favicon" decoding="async" src="https://example.com/icon.png?size=64&amp;v=1"></span>',
      '<span class="satteri-link-card__media"><img alt="preview > card" class="satteri-link-card__image" decoding="async" loading="lazy" src="https://example.com/og-1.png?w=1200&amp;h=630" /></span>',
      "</a>",
      '<a class="satteri-link-card" href="https://example.com/2">',
      '<span class="satteri-link-card__meta"><img alt="" class="satteri-link-card__favicon" decoding="async" src="https://example.com/icon.png?size=64&amp;v=1"></span>',
      "</a>",
    ].join("\n");

    const transform = vi.fn(async ({ kind }: { src: string; kind: "thumbnail" | "favicon" }) =>
      kind === "thumbnail"
        ? {
            src: "/_astro/og-1.webp?a=1&b=2",
            srcset: "/_astro/og-1-280.webp 280w, /_astro/og-1-560.webp 560w",
            sizes: "(min-width: 768px) 256px, 40vw",
            width: 280,
            height: 140,
          }
        : {
            src: "/_astro/icon.webp",
            width: 32,
            height: 32,
          },
    );

    const output = await rewriteLinkCardImages(html, transform);

    expect(transform).toHaveBeenCalledTimes(2);
    expect(transform).toHaveBeenCalledWith({
      src: "https://example.com/icon.png?size=64&v=1",
      kind: "favicon",
    });
    expect(transform).toHaveBeenCalledWith({
      src: "https://example.com/og-1.png?w=1200&h=630",
      kind: "thumbnail",
    });
    expect(output).toContain(
      '<img class="article-photo" src="https://example.com/photo.jpg" alt="a > b">',
    );
    expect(output).toContain('src="/_astro/og-1.webp?a=1&amp;b=2"');
    expect(output).toContain('srcset="/_astro/og-1-280.webp 280w, /_astro/og-1-560.webp 560w"');
    expect(output).toContain('sizes="(min-width: 768px) 256px, 40vw"');
    expect(output).toContain('width="280"');
    expect(output).toContain('height="140"');
    expect(output).toContain('loading="lazy"');
    expect(output).toContain(" />");
  });

  test("preserves original markup when transform returns undefined or rejects", async () => {
    const original =
      '<img alt="" class="satteri-link-card__favicon" src="https://example.com/favicon.ico">';

    await expect(rewriteLinkCardImages(original, () => undefined)).resolves.toBe(original);
    await expect(
      rewriteLinkCardImages(original, async () => {
        throw new Error("cannot optimize ico");
      }),
    ).resolves.toBe(original);
  });

  test("createAstroImageTransformer optimizes raster thumbnails/favicons, caps widths, and skips SVG/ICO", async () => {
    const inferRemoteSize = vi.fn(async (url: string) => {
      if (url.includes("og.png")) {
        return { width: 400, height: 200, format: "png" };
      }
      if (url.includes("apple-touch-icon.png")) {
        return { width: 512, height: 512, format: "png" };
      }
      if (url.includes("vector-without-ext")) {
        return { width: 64, height: 64, format: "svg" };
      }
      throw new Error(`Unexpected probe: ${url}`);
    });
    const getImage = vi.fn(
      async (input: { src: string; width: number; height: number; widths?: number[] }) => ({
        src: `/_astro/opt-${input.width}x${input.height}.webp`,
        srcSet: {
          attribute: input.widths
            ? input.widths.map((w) => `/_astro/opt-${w}w.webp ${w}w`).join(", ")
            : "",
        },
      }),
    );

    const transformer = createAstroImageTransformer({ getImage, inferRemoteSize });
    const html = [
      '<img alt="" class="satteri-link-card__image" src="https://example.com/og.png">',
      '<img alt="" class="satteri-link-card__image" src="https://example.com/og.png">',
      '<img alt="" class="satteri-link-card__favicon" src="https://example.com/apple-touch-icon.png">',
      '<img alt="" class="satteri-link-card__favicon" src="https://example.com/favicon.svg">',
      '<img alt="" class="satteri-link-card__favicon" src="https://example.com/favicon.ico">',
      '<img alt="" class="satteri-link-card__favicon" src="https://example.com/vector-without-ext">',
    ].join("\n");

    const output = await rewriteLinkCardImages(html, transformer);

    expect(inferRemoteSize).toHaveBeenCalledTimes(3);
    expect(getImage).toHaveBeenCalledTimes(2);
    expect(getImage).toHaveBeenCalledWith({
      src: "https://example.com/og.png",
      width: 320,
      height: 160,
      widths: [320],
      format: "webp",
      quality: 90,
    });
    expect(getImage).toHaveBeenCalledWith({
      src: "https://example.com/apple-touch-icon.png",
      width: 32,
      height: 32,
      format: "webp",
      quality: 90,
    });
    expect(output).toContain('src="/_astro/opt-320x160.webp"');
    expect(output).toContain('srcset="/_astro/opt-320w.webp 320w"');
    expect(output).toContain('src="/_astro/opt-32x32.webp"');
    expect(output).toContain('src="https://example.com/favicon.svg"');
    expect(output).toContain('src="https://example.com/favicon.ico"');
    expect(output).toContain('src="https://example.com/vector-without-ext"');
  });

  test("ignores comments, rawtext elements, surrounding attributes, and clears stale srcset", async () => {
    const html = [
      '<!-- <img class="satteri-link-card__image" src="https://example.com/comment.png"> -->',
      '<script>const x = \'<img class="satteri-link-card__image" src="https://example.com/script.png">\';</script>',
      '<div data-tpl=\'<img class="satteri-link-card__image" src="https://example.com/attr.png">\'></div>',
      '<img alt="<img class=\'satteri-link-card__image\' src=\'https://example.com/nested.png\'>" class="satteri-link-card__image" src="https://example.com/real.png" srcset="https://example.com/old.png 1x" sizes="100vw" width="999" height="500">',
    ].join("\n");

    const transform = vi.fn(async () => ({ src: "/_astro/clean.webp" }));
    const output = await rewriteLinkCardImages(html, transform);

    expect(transform).toHaveBeenCalledTimes(1);
    expect(transform).toHaveBeenCalledWith({
      src: "https://example.com/real.png",
      kind: "thumbnail",
    });
    expect(output).toContain("https://example.com/comment.png");
    expect(output).toContain("https://example.com/script.png");
    expect(output).toContain("https://example.com/attr.png");
    expect(output).toContain('src="/_astro/clean.webp"');
    expect(output).not.toContain("https://example.com/old.png");
    expect(output).not.toContain('sizes="100vw"');
    expect(output).not.toContain('width="999"');
  });

  test("retries transient errors and omits sizes when srcset is empty or widths is []", async () => {
    const inferRemoteSize = vi
      .fn()
      .mockRejectedValueOnce(new Error("transient timeout"))
      .mockResolvedValueOnce({ width: 400, height: 200, format: "png" });
    const getImage = vi.fn(async () => ({
      src: "/_astro/recovered.webp",
      srcSet: { attribute: "" },
    }));
    const transformer = createAstroImageTransformer({
      getImage,
      inferRemoteSize,
      thumbnailWidths: [],
    });
    const html = '<img class="satteri-link-card__image" src="https://example.com/flaky.png">';

    const first = await rewriteLinkCardImages(html, transformer);
    expect(first).toBe(html);

    const second = await rewriteLinkCardImages(html, transformer);
    expect(second).toContain('src="/_astro/recovered.webp"');
    expect(second).not.toContain("srcset=");
    expect(second).not.toContain("sizes=");
    expect(getImage).toHaveBeenCalledWith({
      src: "https://example.com/flaky.png",
      width: 320,
      height: 160,
      format: "webp",
      quality: 90,
    });
  });
});

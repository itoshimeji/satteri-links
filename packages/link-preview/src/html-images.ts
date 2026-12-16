import { SAXParser, type StartTag } from "parse5-sax-parser";
import type { ImageKind, ResolvedImage } from "./types.js";

export type HtmlImageTransformContext<Kind extends ImageKind = ImageKind> = {
  src: string;
  kind: Kind;
};

export type HtmlImageTransformer<Kind extends ImageKind = ImageKind> = (
  context: HtmlImageTransformContext<Kind>,
) => ResolvedImage | string | undefined | Promise<ResolvedImage | string | undefined>;

export type AstroImageTransformInput = {
  src: string;
  width: number;
  height: number;
  widths?: number[];
  format?: string;
  quality?: number | string;
};

export type AstroImageTransformResult = {
  src: string;
  srcSet?: {
    attribute?: string;
  };
};

export type AstroRemoteSizeResult = {
  width: number;
  height: number;
  format: string;
};

export type CreateAstroImageTransformerOptions = {
  /** Pass `getImage` imported from `"astro:assets"`. */
  getImage: (options: AstroImageTransformInput) => Promise<AstroImageTransformResult>;
  /** Pass `inferRemoteSize` imported from `"astro:assets"`. */
  inferRemoteSize: (url: string) => Promise<AstroRemoteSizeResult>;
  /** Output format passed to `getImage`. Defaults to `"webp"`. */
  format?: string;
  /** Optional quality preset or number passed to `getImage`. Defaults to `90`. */
  quality?: number | string;
  /** Fallback width for card thumbnails in CSS pixels. Defaults to `320`. */
  thumbnailWidth?: number;
  /**
   * Responsive `srcset` candidate widths for card thumbnails.
   * Defaults to `[320, 640, 960]`. Pass `[]` to disable `srcset`.
   */
  thumbnailWidths?: number[];
  /** `sizes` attribute paired with thumbnail `srcset`. Defaults to `"(min-width: 768px) 320px, 50vw"`. */
  thumbnailSizes?: string;
  /** Target width for raster favicons in CSS/device pixels. Defaults to `32`. */
  faviconWidth?: number;
};

const OPTIMIZABLE_RASTER_FORMATS = new Set(["avif", "gif", "jpeg", "jpg", "png", "tiff", "webp"]);
const SKIPPED_PATH_EXTENSIONS = [".ico", ".svg"];
const DEFAULT_QUALITY = 90;
const DEFAULT_THUMBNAIL_WIDTH = 320;
const DEFAULT_THUMBNAIL_WIDTHS = [320, 640, 960];
const DEFAULT_THUMBNAIL_SIZES = "(min-width: 768px) 320px, 50vw";
const DEFAULT_FAVICON_WIDTH = 32;
const STALE_IMAGE_ATTRIBUTES = new Set(["srcset", "sizes", "width", "height"]);

export function normalizePositiveInteger(value: number | undefined): number | undefined {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return Math.max(1, Math.round(value));
}

export function normalizeResolvedImage(
  candidate: ResolvedImage | string | undefined,
): ResolvedImage | undefined {
  if (typeof candidate === "string") {
    const src = candidate.trim();
    return src ? { src } : undefined;
  }
  if (candidate && typeof candidate.src === "string") {
    const src = candidate.src.trim();
    if (!src) {
      return undefined;
    }
    const srcset = candidate.srcset?.trim() || undefined;
    const sizes = srcset ? candidate.sizes?.trim() || undefined : undefined;
    const width = normalizePositiveInteger(candidate.width);
    const height = normalizePositiveInteger(candidate.height);
    return {
      src,
      ...(srcset ? { srcset } : {}),
      ...(sizes ? { sizes } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
    };
  }
  return undefined;
}

function isOptimizableRemoteUrl(src: string): boolean {
  try {
    const url = new URL(src);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return false;
    }
    const pathname = url.pathname.toLowerCase();
    return !SKIPPED_PATH_EXTENSIONS.some((extension) => pathname.endsWith(extension));
  } catch {
    return false;
  }
}

/**
 * Creates a deduplicated image transformer backed by Astro's `getImage` and `inferRemoteSize`
 * from `"astro:assets"` without adding an Astro runtime dependency or image codecs.
 *
 * One instance can be shared across both `rewriteLinkCardImages` and `rewriteLinkMentionImages`.
 * Non-raster assets (such as `.svg` and `.ico` favicons) return `undefined` so the original
 * `<img>` markup is preserved. Transient failures are evicted from the cache so later calls
 * can retry.
 */
export function createAstroImageTransformer(
  options: CreateAstroImageTransformerOptions,
): HtmlImageTransformer<ImageKind> {
  const format = options.format ?? "webp";
  const quality = options.quality ?? DEFAULT_QUALITY;
  const thumbnailWidth =
    normalizePositiveInteger(options.thumbnailWidth) ?? DEFAULT_THUMBNAIL_WIDTH;
  const hasExplicitEmptyWidths =
    options.thumbnailWidths !== undefined && options.thumbnailWidths.length === 0;
  const thumbnailWidths = Array.from(
    new Set(
      (options.thumbnailWidths ?? DEFAULT_THUMBNAIL_WIDTHS)
        .map((candidate) => normalizePositiveInteger(candidate))
        .filter((candidate): candidate is number => candidate !== undefined),
    ),
  ).sort((a, b) => a - b);
  const thumbnailSizes = options.thumbnailSizes ?? DEFAULT_THUMBNAIL_SIZES;
  const faviconWidth = normalizePositiveInteger(options.faviconWidth) ?? DEFAULT_FAVICON_WIDTH;
  const cache = new Map<string, Promise<ResolvedImage | undefined>>();

  return ({ src, kind }) => {
    if (!isOptimizableRemoteUrl(src)) {
      return undefined;
    }
    const key = `${kind}:${src}`;
    const cached = cache.get(key);
    if (cached) {
      return cached;
    }

    const pending = (async (): Promise<ResolvedImage | undefined> => {
      try {
        const probed = await options.inferRemoteSize(src);
        if (
          !OPTIMIZABLE_RASTER_FORMATS.has(probed.format.toLowerCase()) ||
          !Number.isFinite(probed.width) ||
          !Number.isFinite(probed.height) ||
          probed.width <= 0 ||
          probed.height <= 0
        ) {
          return undefined;
        }

        if (kind === "thumbnail") {
          const targetWidth = Math.max(1, Math.round(Math.min(thumbnailWidth, probed.width)));
          const targetHeight = Math.max(
            1,
            Math.round((targetWidth * probed.height) / probed.width),
          );
          let widths: number[] | undefined;
          if (!hasExplicitEmptyWidths && thumbnailWidths.length > 0) {
            const capped = thumbnailWidths.filter((candidate) => candidate <= probed.width);
            widths = capped.length > 0 ? capped : [Math.max(1, Math.round(probed.width))];
          }
          const image = await options.getImage({
            src,
            width: targetWidth,
            height: targetHeight,
            ...(widths ? { widths } : {}),
            format,
            ...(quality !== undefined ? { quality } : {}),
          });

          const srcset = image.srcSet?.attribute?.trim() || undefined;
          return {
            src: image.src,
            ...(srcset ? { srcset, sizes: thumbnailSizes } : {}),
            width: targetWidth,
            height: targetHeight,
          };
        }

        const targetWidth = Math.max(1, Math.round(Math.min(faviconWidth, probed.width)));
        const targetHeight = Math.max(1, Math.round((targetWidth * probed.height) / probed.width));
        const image = await options.getImage({
          src,
          width: targetWidth,
          height: targetHeight,
          format,
          ...(quality !== undefined ? { quality } : {}),
        });

        const srcset = image.srcSet?.attribute?.trim() || undefined;
        return {
          src: image.src,
          ...(srcset ? { srcset } : {}),
          width: targetWidth,
          height: targetHeight,
        };
      } catch {
        cache.delete(key);
        return undefined;
      }
    })();

    cache.set(key, pending);
    return pending;
  };
}

type MatchedImgTag<Kind extends ImageKind> = {
  start: number;
  end: number;
  raw: string;
  selfClosing: boolean;
  attrs: Array<{ name: string; value: string }>;
  src: string;
  kind: Kind;
};

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function scanHtmlImages<Kind extends ImageKind>(
  html: string,
  detectKind: (classes: string[]) => Kind | undefined,
): Promise<Array<MatchedImgTag<Kind>>> {
  const matches: Array<MatchedImgTag<Kind>> = [];
  const parser = new SAXParser({ sourceCodeLocationInfo: true });

  parser.on("startTag", (token: StartTag) => {
    if (token.tagName !== "img" || !token.sourceCodeLocation) {
      return;
    }
    const classAttr = token.attrs.find((attr) => attr.name === "class");
    if (!classAttr) {
      return;
    }
    const kind = detectKind(classAttr.value.split(/\s+/).filter(Boolean));
    if (!kind) {
      return;
    }
    const src = token.attrs.find((attr) => attr.name === "src")?.value.trim();
    if (!src) {
      return;
    }
    const start = token.sourceCodeLocation.startOffset;
    const end = token.sourceCodeLocation.endOffset;
    matches.push({
      start,
      end,
      raw: html.slice(start, end),
      selfClosing: token.selfClosing,
      attrs: token.attrs.map(({ name, value }) => ({ name, value })),
      src,
      kind,
    });
  });

  await new Promise<void>((resolve, reject) => {
    parser.once("error", reject);
    parser.end(html, resolve);
  });

  return matches;
}

function setAttribute(
  attributes: Array<{ name: string; value: string }>,
  name: string,
  value: string,
  options: { onlyIfMissing?: boolean } = {},
): void {
  const existing = attributes.find((attr) => attr.name === name);
  if (existing) {
    if (!options.onlyIfMissing) {
      existing.value = value;
    }
    return;
  }
  attributes.push({ name, value });
}

function serializeImgTag(
  attributes: Array<{ name: string; value: string }>,
  selfClosing: boolean,
): string {
  const serialized = attributes
    .map((attr) => ` ${attr.name}="${escapeHtmlAttribute(attr.value)}"`)
    .join("");
  return `<img${serialized}${selfClosing ? " />" : ">"}`;
}

/**
 * Rewrites matching `<img>` tags in serialized HTML using WHATWG HTML5 tokenization (`parse5`).
 *
 * Comments, rawtext elements (`<script>`, `<style>`, `<textarea>`), and quoted attributes on
 * surrounding tags are left untouched. Duplicate `(kind, src)` pairs within one call share a
 * single transform invocation, stale responsive attributes are cleared on rewrite, and failures
 * preserve the original `<img>` tag.
 */
export async function rewriteHtmlImages<Kind extends ImageKind>(
  html: string,
  detectKind: (classes: string[]) => Kind | undefined,
  transform: HtmlImageTransformer<Kind>,
): Promise<string> {
  if (!html.includes("<img") && !html.includes("<IMG") && !/<img(?=[\s/>])/i.test(html)) {
    return html;
  }
  const matches = await scanHtmlImages(html, detectKind);
  if (matches.length === 0) {
    return html;
  }

  const cache = new Map<string, Promise<ResolvedImage | undefined>>();
  function resolveOnce(src: string, kind: Kind): Promise<ResolvedImage | undefined> {
    const key = `${kind}:${src}`;
    const cached = cache.get(key);
    if (cached) {
      return cached;
    }
    const pending = Promise.resolve()
      .then(() => transform({ src, kind }))
      .then(normalizeResolvedImage, () => undefined);
    cache.set(key, pending);
    return pending;
  }

  const resolvedList = await Promise.all(
    matches.map((match) => resolveOnce(match.src, match.kind)),
  );

  let result = "";
  let cursor = 0;
  for (const [index, match] of matches.entries()) {
    const resolved = resolvedList[index];
    result += html.slice(cursor, match.start);
    if (!resolved) {
      result += match.raw;
    } else {
      const nextAttributes = match.attrs
        .filter((attr) => !STALE_IMAGE_ATTRIBUTES.has(attr.name))
        .map((attr) => ({ ...attr }));
      setAttribute(nextAttributes, "src", resolved.src);
      if (resolved.srcset) {
        setAttribute(nextAttributes, "srcset", resolved.srcset);
        if (resolved.sizes) {
          setAttribute(nextAttributes, "sizes", resolved.sizes);
        }
      }
      if (resolved.width !== undefined) {
        setAttribute(nextAttributes, "width", String(resolved.width));
      }
      if (resolved.height !== undefined) {
        setAttribute(nextAttributes, "height", String(resolved.height));
      }
      setAttribute(nextAttributes, "decoding", "async", { onlyIfMissing: true });
      setAttribute(nextAttributes, "loading", "lazy", { onlyIfMissing: true });
      result += serializeImgTag(nextAttributes, match.selfClosing);
    }
    cursor = match.end;
  }
  result += html.slice(cursor);
  return result;
}

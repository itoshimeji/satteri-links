import {
  createAstroImageTransformer,
  rewriteHtmlImages,
  type AstroImageTransformInput,
  type AstroImageTransformResult,
  type AstroRemoteSizeResult,
  type CreateAstroImageTransformerOptions,
  type HtmlImageTransformContext,
  type HtmlImageTransformer,
} from "@itoshinji/link-preview";
import type { ImageKind } from "./types.js";

export { createAstroImageTransformer };
export type {
  AstroImageTransformInput,
  AstroImageTransformResult,
  AstroRemoteSizeResult,
  CreateAstroImageTransformerOptions,
};

export type RewriteLinkCardImageContext = HtmlImageTransformContext<ImageKind>;
export type RewriteLinkCardImageTransformer = HtmlImageTransformer<ImageKind>;

function detectLinkCardImageKind(classes: string[]): ImageKind | undefined {
  if (classes.includes("satteri-link-card__image")) {
    return "thumbnail";
  }
  if (classes.includes("satteri-link-card__favicon")) {
    return "favicon";
  }
  return undefined;
}

/**
 * Rewrites `satteri-link-card` thumbnail and favicon `<img>` tags in rendered HTML.
 *
 * Useful in frameworks like Astro where image optimization (`astro:assets` `getImage()`)
 * runs during page rendering rather than Markdown HAST processing. Duplicate `(kind, src)`
 * pairs within one call share a single transform invocation, stale responsive attributes are
 * cleared on rewrite, and failures preserve the original `<img>` tag unchanged.
 */
export function rewriteLinkCardImages(
  html: string,
  transform: RewriteLinkCardImageTransformer,
): Promise<string> {
  return rewriteHtmlImages(html, detectLinkCardImageKind, transform);
}

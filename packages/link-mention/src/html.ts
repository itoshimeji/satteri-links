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

export { createAstroImageTransformer };
export type {
  AstroImageTransformInput,
  AstroImageTransformResult,
  AstroRemoteSizeResult,
  CreateAstroImageTransformerOptions,
};

export type RewriteLinkMentionImageContext = HtmlImageTransformContext<"favicon">;
export type RewriteLinkMentionImageTransformer = HtmlImageTransformer<"favicon">;

function detectLinkMentionImageKind(classes: string[]): "favicon" | undefined {
  return classes.includes("satteri-link-mention__favicon") ? "favicon" : undefined;
}

/**
 * Rewrites `satteri-link-mention` favicon `<img>` tags in rendered HTML.
 *
 * Duplicate favicon URLs within one call share a single transform invocation,
 * stale responsive attributes are cleared on rewrite, and failures preserve the
 * original `<img>` tag unchanged.
 */
export function rewriteLinkMentionImages(
  html: string,
  transform: RewriteLinkMentionImageTransformer,
): Promise<string> {
  return rewriteHtmlImages(html, detectLinkMentionImageKind, transform);
}

import { normalizePositiveInteger } from "@itoshinji/link-preview";
import type { HastNode } from "satteri";
import type { LinkMetadata, MentionOptions, MentionPart, ResolvedImage } from "./types.js";

type HastElement = Extract<HastNode, { type: "element" }>;
type HastText = Extract<HastNode, { type: "text" }>;

function text(value: string): HastText {
  return { type: "text", value };
}

function element(
  tagName: string,
  properties: HastElement["properties"],
  children: HastElement["children"],
): HastElement {
  return { children, properties, tagName, type: "element" };
}

function createLinkElement(
  metadata: LinkMetadata,
  part: MentionPart,
  faviconAsset?: ResolvedImage,
): HastElement | undefined {
  switch (part) {
    case "favicon": {
      const asset = faviconAsset ?? (metadata.favicon ? { src: metadata.favicon } : undefined);
      return asset ? createFavicon(asset) : undefined;
    }
    case "siteName":
      return metadata.siteName ? createSiteName(metadata.siteName) : undefined;
    case "title":
      return createTitle(metadata.title);
  }
}

function createFavicon(asset: ResolvedImage): HastElement {
  const srcset = asset.srcset?.trim() || undefined;
  const sizes = srcset ? asset.sizes?.trim() || undefined : undefined;
  const width = normalizePositiveInteger(asset.width);
  const height = normalizePositiveInteger(asset.height);
  return element(
    "img",
    {
      alt: "",
      className: ["satteri-link-mention__favicon"],
      decoding: "async",
      loading: "lazy",
      src: asset.src,
      ...(srcset ? { srcSet: srcset } : {}),
      ...(sizes ? { sizes } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
    },
    [],
  );
}

function createSiteName(siteName: string): HastElement {
  return element(
    "span",
    {
      className: ["satteri-link-mention__site-name"],
    },
    [text(siteName)],
  );
}

function createTitle(title: string): HastElement {
  return element(
    "span",
    {
      className: ["satteri-link-mention__title"],
    },
    [text(title)],
  );
}

function placeParts(
  metadata: LinkMetadata,
  mention: Required<MentionOptions>,
  faviconAsset?: ResolvedImage,
): HastElement[] {
  const used = new Set<string>();

  return mention.order.flatMap((part) => {
    if (used.has(part)) {
      throw new Error("there are duplicate elements in the mention.order field");
    }
    used.add(part);

    if (!mention[part]) {
      return [];
    }

    const element = createLinkElement(metadata, part, faviconAsset);
    return element ? [element] : [];
  });
}

type renderLinkMentionOptions = {
  mention: Required<MentionOptions>;
  openInNewTab: boolean;
};

export function renderLinkMention(
  metadata: LinkMetadata,
  options: renderLinkMentionOptions,
  faviconAsset?: ResolvedImage,
): HastElement {
  const children = placeParts(metadata, options.mention, faviconAsset);

  const mention = element(
    "a",
    {
      className: ["satteri-link-mention"],
      href: metadata.url,
      ...(options.openInNewTab ? { rel: ["noopener", "noreferrer"], target: "_blank" } : {}),
    },
    [...children],
  );

  return mention;
}

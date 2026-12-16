import { normalizePositiveInteger } from "@itoshinji/link-preview";
import type { HastNode } from "satteri";
import type { LinkMetadata, ResolvedImage, ThumbnailOptions } from "./types.js";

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

type renderLinkCardOptions = {
  shortenUrl: boolean;
  thumbnail: false | ThumbnailOptions;
  favicon: boolean;
  openInNewTab: boolean;
};

export type LinkCardResolvedAssets = {
  image?: ResolvedImage;
  favicon?: ResolvedImage;
};

function imageProperties(className: string, asset: ResolvedImage): HastElement["properties"] {
  const srcset = asset.srcset?.trim() || undefined;
  const sizes = srcset ? asset.sizes?.trim() || undefined : undefined;
  const width = normalizePositiveInteger(asset.width);
  const height = normalizePositiveInteger(asset.height);
  return {
    alt: "",
    className: [className],
    decoding: "async",
    loading: "lazy",
    src: asset.src,
    ...(srcset ? { srcSet: srcset } : {}),
    ...(sizes ? { sizes } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
  };
}

export function renderLinkCard(
  metadata: LinkMetadata,
  options: renderLinkCardOptions,
  assets?: LinkCardResolvedAssets,
): HastElement {
  const url = new URL(metadata.url);
  const thumbnailPosition =
    options.thumbnail === false ? undefined : (options.thumbnail.position ?? "right");
  const faviconAsset =
    assets?.favicon ?? (metadata.favicon ? { src: metadata.favicon } : undefined);
  const imageAsset = assets?.image ?? (metadata.image ? { src: metadata.image } : undefined);
  // Build HAST nodes instead of interpolating raw HTML. Sätteri's serializer
  // then escapes metadata text and attributes as part of normal HTML output.
  const host = element("span", { className: ["satteri-link-card__host"] }, [
    text(options.shortenUrl ? url.hostname : url.href),
  ]);
  const meta = element("span", { className: ["satteri-link-card__meta"] }, [
    ...(options.favicon && faviconAsset
      ? [element("img", imageProperties("satteri-link-card__favicon", faviconAsset), [])]
      : []),
    host,
  ]);
  const body = element("span", { className: ["satteri-link-card__body"] }, [
    element("span", { className: ["satteri-link-card__title"] }, [text(metadata.title)]),
    ...(metadata.description
      ? [
          element("span", { className: ["satteri-link-card__description"] }, [
            text(metadata.description),
          ]),
        ]
      : []),
    meta,
  ]);

  function createLinkCard(children: HastElement[]): HastElement {
    return element(
      "a",
      {
        className: ["satteri-link-card"],
        href: metadata.url,
        ...(options.openInNewTab ? { rel: ["noopener", "noreferrer"], target: "_blank" } : {}),
      },
      [...children],
    );
  }

  function createMedia(asset: ResolvedImage): HastElement {
    return element("span", { className: ["satteri-link-card__media"] }, [
      element("img", imageProperties("satteri-link-card__image", asset), []),
    ]);
  }

  return imageAsset !== undefined && thumbnailPosition !== undefined
    ? createLinkCard(
        thumbnailPosition === "right"
          ? [body, createMedia(imageAsset)]
          : [createMedia(imageAsset), body],
      )
    : createLinkCard([body]);
}

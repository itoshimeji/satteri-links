import { createLinkPreviewResolvers, normalizeResolvedImage } from "@itoshinji/link-preview";
import { defineHastPlugin } from "satteri";
import { findEmptyUrl } from "./candidate.js";
import { createFileSystemImageCacheStore } from "./image-store.js";
import { renderLinkMention } from "./render.js";
import type {
  LinkMetadata,
  ResolvedImage,
  ResolvedSatteriLinkMentionOptions,
  SatteriLinkMentionOptions,
} from "./types.js";

const DEFAULT_METADATA_CACHE_DIRECTORY = ".cache/satteri-link-mention";

function resolveOptions(options: SatteriLinkMentionOptions): ResolvedSatteriLinkMentionOptions {
  const metadataCache = options.metadataCache ?? {};
  const imageCache = options.imageCache ?? false;
  const imageCacheOptions = imageCache === true ? {} : imageCache;

  return {
    metadataCache:
      metadataCache === false
        ? false
        : {
            directory: metadataCache.directory ?? DEFAULT_METADATA_CACHE_DIRECTORY,
            maxAge: metadataCache.maxAge,
            staleOnError: metadataCache.staleOnError,
          },
    imageCache:
      imageCacheOptions === false
        ? false
        : {
            maxImageBytes: imageCacheOptions.maxImageBytes,
            store: imageCacheOptions.store ?? createFileSystemImageCacheStore(),
          },
    transformImage: options.transformImage,
    mention: {
      favicon: options.mention?.favicon ?? true,
      siteName: options.mention?.siteName ?? true,
      title: options.mention?.title ?? true,
      order: options.mention?.order ?? ["favicon", "siteName", "title"],
    },
    openInNewTab: options.openInNewTab ?? true,
  };
}

export function satteriLinkMention(options: SatteriLinkMentionOptions = {}) {
  const resolvedOptions = resolveOptions(options);
  const { resolveMetadata, resolveImageAsset } = createLinkPreviewResolvers({
    cache: resolvedOptions.metadataCache,
    fetch: options.fetch,
    maxConcurrentRequests: options.maxConcurrentRequests,
    maxConcurrentRequestsPerHost: options.maxConcurrentRequestsPerHost,
    image:
      resolvedOptions.imageCache === false
        ? undefined
        : {
            maxBytes: resolvedOptions.imageCache.maxImageBytes,
            store: resolvedOptions.imageCache.store,
          },
  });

  async function resolveFavicon(
    metadata: LinkMetadata,
    url: URL,
  ): Promise<ResolvedImage | undefined> {
    if (!resolvedOptions.mention.favicon || !metadata.favicon) {
      return undefined;
    }

    const baseAsset = resolveImageAsset
      ? ((await resolveImageAsset(metadata.favicon, { kind: "favicon" })) ?? {
          src: metadata.favicon,
        })
      : { src: metadata.favicon };

    if (!resolvedOptions.transformImage) {
      return baseAsset;
    }

    try {
      const transformed = await resolvedOptions.transformImage({
        src: baseAsset.src,
        kind: "favicon",
        metadata,
        url,
      });
      return normalizeResolvedImage(transformed) ?? baseAsset;
    } catch {
      return baseAsset;
    }
  }

  return defineHastPlugin({
    name: "satteri-link-mention",
    element: {
      filter: ["a"],
      async visit(node, context) {
        const url = findEmptyUrl(node, context);
        if (!url) {
          return;
        }

        const metadata = await resolveMetadata(url);
        if (!metadata) {
          return;
        }

        const faviconAsset = await resolveFavicon(metadata, url);
        return renderLinkMention(
          faviconAsset ? metadata : { ...metadata, favicon: undefined },
          {
            mention: resolvedOptions.mention,
            openInNewTab: resolvedOptions.openInNewTab,
          },
          faviconAsset,
        );
      },
    },
  });
}

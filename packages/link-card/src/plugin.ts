import { createLinkPreviewResolvers, normalizeResolvedImage } from "@itoshinji/link-preview";
import { defineHastPlugin } from "satteri";
import { findBareUrl } from "./candidate.js";
import { createFileSystemImageCacheStore } from "./image-store.js";
import { renderLinkCard, type LinkCardResolvedAssets } from "./render.js";
import type {
  ImageKind,
  LinkMetadata,
  ResolvedImage,
  ResolvedSatteriLinkCardOptions,
  SatteriLinkCardOptions,
} from "./types.js";
import { hasIgnoredExtension } from "./url.js";

const DEFAULT_METADATA_CACHE_DIRECTORY = ".cache/satteri-link-card";

function resolveOptions(options: SatteriLinkCardOptions): ResolvedSatteriLinkCardOptions {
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
    shortenUrl: options.shortenUrl ?? true,
    thumbnail: options.thumbnail ?? { position: "right" },
    favicon: options.favicon !== false,
    ignoreExtensions: options.ignoreExtensions ?? [],
    transformMetadata: options.transformMetadata,
    transformImage: options.transformImage,
    imageCache:
      imageCacheOptions === false
        ? false
        : {
            maxImageBytes: imageCacheOptions.maxImageBytes,
            store: imageCacheOptions.store ?? createFileSystemImageCacheStore(),
          },
    openInNewTab: options.openInNewTab ?? true,
  };
}

export function satteriLinkCard(options: SatteriLinkCardOptions = {}) {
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

  async function resolveAsset(
    source: string | undefined,
    kind: ImageKind,
    metadata: Readonly<LinkMetadata>,
    url: URL,
  ): Promise<ResolvedImage | undefined> {
    if (!source) {
      return undefined;
    }
    const baseAsset = resolveImageAsset
      ? ((await resolveImageAsset(source, { kind })) ?? { src: source })
      : { src: source };

    if (!resolvedOptions.transformImage) {
      return baseAsset;
    }

    try {
      const transformed = await resolvedOptions.transformImage({
        src: baseAsset.src,
        kind,
        metadata,
        url,
      });
      return normalizeResolvedImage(transformed) ?? baseAsset;
    } catch {
      return baseAsset;
    }
  }

  async function resolveAssets(metadata: LinkMetadata, url: URL): Promise<LinkCardResolvedAssets> {
    const [image, favicon] = await Promise.all([
      resolvedOptions.thumbnail === false
        ? undefined
        : resolveAsset(metadata.image, "thumbnail", metadata, url),
      resolvedOptions.favicon
        ? resolveAsset(metadata.favicon, "favicon", metadata, url)
        : undefined,
    ]);

    return {
      image: metadata.image ? image : undefined,
      favicon: metadata.favicon ? favicon : undefined,
    };
  }

  return defineHastPlugin({
    name: "satteri-link-card",
    // Bare URL detection compares the paragraph's source range with its href.
    options: { position: true },
    element: {
      filter: ["p"],
      async visit(node, context) {
        const url = findBareUrl(node, context);
        if (!url || hasIgnoredExtension(url, resolvedOptions.ignoreExtensions)) {
          return;
        }

        const metadata = await resolveMetadata(url);
        if (!metadata) {
          return;
        }

        let renderMetadata = metadata;
        if (resolvedOptions.transformMetadata) {
          try {
            const transformed = await resolvedOptions.transformMetadata(metadata, url);
            renderMetadata = { ...transformed, url: metadata.url };
          } catch {
            // Metadata transformation is optional; retain the fetched value on failure.
          }
        }

        const assets = await resolveAssets(renderMetadata, url);
        return renderLinkCard(
          renderMetadata,
          {
            shortenUrl: resolvedOptions.shortenUrl,
            thumbnail: resolvedOptions.thumbnail,
            favicon: resolvedOptions.favicon,
            openInNewTab: resolvedOptions.openInNewTab,
          },
          assets,
        );
      },
    },
  });
}

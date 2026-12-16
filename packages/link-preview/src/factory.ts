import { MetadataCache } from "./cache.js";
import { FetchQueue } from "./concurrency.js";
import { normalizeResolvedImage } from "./html-images.js";
import { fetchImage } from "./image-fetch.js";
import { fetchMetadata } from "./metadata.js";
import type {
  CreateImageResolverOptions,
  CreateLinkPreviewResolversOptions,
  CreateMetadataResolverOptions,
  ImageResolutionContext,
  LinkMetadata,
  ResolvedImage,
} from "./types.js";

const DEFAULT_MAX_HTML_BYTES = 1024 * 1024;
const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 5000;

export type MetadataResolver = (url: URL) => Promise<LinkMetadata | undefined>;

export function createMetadataResolver(
  options: CreateMetadataResolverOptions = {},
): MetadataResolver {
  return metadataResolver(options, new FetchQueue(options));
}

function metadataResolver(
  options: CreateMetadataResolverOptions,
  queue: FetchQueue,
): MetadataResolver {
  const fetch = options.fetch ?? globalThis.fetch;
  const maxHtmlBytes = options.maxHtmlBytes ?? DEFAULT_MAX_HTML_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const cache = !options.cache ? undefined : new MetadataCache(options.cache);
  const staleOnError = options.cache ? (options.cache.staleOnError ?? true) : false;
  const inflight = new Map<string, Promise<LinkMetadata | undefined>>();

  return async (url) => {
    const key = url.href;
    const pending = inflight.get(key);
    if (pending) {
      return pending;
    }

    const request = (async () => {
      const cached = await cache?.lookup(key);
      if (cached?.fresh) {
        return cached.metadata;
      }

      try {
        const metadata = await queue.run(url, () =>
          fetchMetadata(url, { fetch, maxBytes: maxHtmlBytes, timeoutMs }),
        );
        await cache?.set(key, metadata).catch(() => undefined);
        return metadata;
      } catch {
        return staleOnError ? cached?.metadata : undefined;
      }
    })();

    inflight.set(key, request);
    try {
      return await request;
    } finally {
      inflight.delete(key);
    }
  };
}

export type ImageResolver = (source: string) => Promise<string | undefined>;

export type ImageAssetResolver = (
  source: string,
  context?: ImageResolutionContext,
) => Promise<ResolvedImage | undefined>;

export function createImageAssetResolver(options: CreateImageResolverOptions): ImageAssetResolver {
  return imageAssetResolver(options, new FetchQueue(options));
}

export function createImageResolver(options: CreateImageResolverOptions): ImageResolver {
  const resolveAsset = createImageAssetResolver(options);
  return async (source) => (await resolveAsset(source))?.src;
}

function imageAssetResolver(
  options: CreateImageResolverOptions,
  queue: FetchQueue,
): ImageAssetResolver {
  const fetch = options.fetch ?? globalThis.fetch;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_IMAGE_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const inflight = new Map<string, Promise<ResolvedImage | undefined>>();

  return async (source, context) => {
    let sourceUrl: URL;
    try {
      sourceUrl = new URL(source);
      if (sourceUrl.protocol !== "http:" && sourceUrl.protocol !== "https:") {
        return undefined;
      }
    } catch {
      return undefined;
    }

    const key = `${context?.kind ?? ""}:${sourceUrl.href}`;
    const pending = inflight.get(key);
    if (pending) {
      return pending;
    }

    const request = (async () => {
      try {
        const cached = normalizeResolvedImage(await options.store.get(sourceUrl, context));
        if (cached) {
          return cached;
        }

        const image = await queue.run(sourceUrl, () =>
          fetchImage(sourceUrl, { fetch, maxBytes, timeoutMs }),
        );
        return (
          normalizeResolvedImage(await options.store.put(sourceUrl, image, context)) ?? {
            src: sourceUrl.href,
          }
        );
      } catch {
        return { src: sourceUrl.href };
      }
    })();

    inflight.set(key, request);
    try {
      return await request;
    } finally {
      inflight.delete(key);
    }
  };
}

/** Creates metadata and optional image resolvers with a shared request budget. */
export function createLinkPreviewResolvers(options: CreateLinkPreviewResolversOptions = {}): {
  resolveMetadata: MetadataResolver;
  resolveImage: ImageResolver | undefined;
  resolveImageAsset: ImageAssetResolver | undefined;
} {
  const queue = new FetchQueue(options);
  const resolveImageAsset = options.image
    ? imageAssetResolver({ ...options.image, fetch: options.fetch }, queue)
    : undefined;
  return {
    resolveMetadata: metadataResolver(options, queue),
    resolveImage: resolveImageAsset
      ? async (source) => (await resolveImageAsset(source))?.src
      : undefined,
    resolveImageAsset,
  };
}

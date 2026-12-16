import type {
  FileSystemMetadataCacheOptions,
  FetchConcurrencyOptions,
  ImageCacheStore,
  ImageKind,
  ImageResolutionContext,
  LinkMetadata,
  ResolvedImage,
} from "@itoshinji/link-preview";

export type { ImageKind, ImageResolutionContext, LinkMetadata, ResolvedImage };

export type MetadataCacheOptions = {
  directory?: string;
  maxAge?: number | false;
  staleOnError?: boolean;
};

export type ThumbnailOptions = {
  position?: "left" | "right";
};

export type MetadataTransformer = (
  metadata: Readonly<LinkMetadata>,
  url: URL,
) => LinkMetadata | Promise<LinkMetadata>;

export type ImageTransformContext = {
  src: string;
  kind: ImageKind;
  metadata: Readonly<LinkMetadata>;
  url: URL;
};

export type ImageTransformer = (
  context: ImageTransformContext,
) => ResolvedImage | string | undefined | Promise<ResolvedImage | string | undefined>;

export type ImageCacheOptions = {
  store?: ImageCacheStore;
  maxImageBytes?: number;
};

export type SatteriLinkCardOptions = FetchConcurrencyOptions & {
  /** Fetch implementation for metadata and image-cache downloads. Defaults to globalThis.fetch. */
  fetch?: typeof globalThis.fetch;
  metadataCache?: MetadataCacheOptions | false;
  shortenUrl?: boolean;
  thumbnail?: false | ThumbnailOptions;
  favicon?: false;
  ignoreExtensions?: string[];
  transformMetadata?: MetadataTransformer;
  transformImage?: ImageTransformer;
  imageCache?: boolean | ImageCacheOptions;
  openInNewTab?: boolean;
};

export type ResolvedSatteriLinkCardOptions = {
  metadataCache: false | FileSystemMetadataCacheOptions;
  shortenUrl: boolean;
  thumbnail: false | ThumbnailOptions;
  favicon: boolean;
  ignoreExtensions: string[];
  transformMetadata?: MetadataTransformer;
  transformImage?: ImageTransformer;
  imageCache: false | { store: ImageCacheStore; maxImageBytes?: number };
  openInNewTab: boolean;
};

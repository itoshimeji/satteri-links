import type {
  FileSystemMetadataCacheOptions,
  FetchConcurrencyOptions,
  ImageCacheStore,
  ImageResolutionContext,
  LinkMetadata,
  ResolvedImage,
} from "@itoshinji/link-preview";

export type { ImageResolutionContext, LinkMetadata, ResolvedImage };

export type MetadataCacheOptions = {
  directory?: string;
  maxAge?: number | false;
  staleOnError?: boolean;
};

export type ImageTransformContext = {
  src: string;
  kind: "favicon";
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

export type MentionPart = "favicon" | "siteName" | "title";

export type MentionOptions = {
  favicon?: boolean;
  siteName?: boolean;
  title?: boolean;
  order?: MentionPart[];
};

export type SatteriLinkMentionOptions = FetchConcurrencyOptions & {
  /** Fetch implementation for metadata and image-cache downloads. Defaults to globalThis.fetch. */
  fetch?: typeof globalThis.fetch;
  metadataCache?: MetadataCacheOptions | false;
  imageCache?: boolean | ImageCacheOptions;
  transformImage?: ImageTransformer;
  mention?: MentionOptions;
  openInNewTab?: boolean;
};

export type ResolvedSatteriLinkMentionOptions = {
  metadataCache: false | FileSystemMetadataCacheOptions;
  imageCache: false | { store: ImageCacheStore; maxImageBytes?: number };
  transformImage?: ImageTransformer;
  mention: Required<MentionOptions>;
  openInNewTab: boolean;
};

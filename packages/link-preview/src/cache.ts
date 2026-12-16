import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { FileSystemMetadataCacheOptions, LinkMetadata } from "./types.js";

type CacheEntry = {
  version: 1;
  fetchedAt: number;
  metadata: LinkMetadata;
  url: string;
};

const CACHE_VERSION = 1;
const DEFAULT_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function isHttpUrlString(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isCacheEntry(value: unknown): value is CacheEntry {
  if (!value || typeof value !== "object") {
    return false;
  }

  const entry = value as Partial<CacheEntry>;
  const metadata = entry.metadata as Partial<LinkMetadata> | undefined;
  return (
    entry.version === CACHE_VERSION &&
    typeof entry.url === "string" &&
    typeof entry.fetchedAt === "number" &&
    Number.isFinite(entry.fetchedAt) &&
    !!metadata &&
    isHttpUrlString(metadata.url) &&
    typeof metadata.title === "string" &&
    isOptionalString(metadata.siteName) &&
    isOptionalString(metadata.description) &&
    isOptionalString(metadata.image) &&
    isOptionalString(metadata.favicon)
  );
}

export type MetadataCacheLookup = {
  metadata: LinkMetadata;
  fresh: boolean;
};

export class MetadataCache {
  readonly #directory: string;
  readonly #maxAge: number | false;

  constructor(options: FileSystemMetadataCacheOptions) {
    this.#directory = options.directory;
    this.#maxAge = options.maxAge ?? DEFAULT_MAX_AGE;
  }

  #path(url: string): string {
    // URLs can contain characters that are unsafe or unwieldy in filenames.
    // A stable hash also keeps the cache layout flat and deterministic.
    const hash = createHash("sha256").update(url).digest("hex");
    return join(this.#directory, `${hash}.json`);
  }

  async lookup(url: string): Promise<MetadataCacheLookup | undefined> {
    try {
      const contents = await readFile(this.#path(url), "utf8");
      const entry: unknown = JSON.parse(contents);

      if (!isCacheEntry(entry) || entry.url !== url) {
        return undefined;
      }

      const fresh = this.#maxAge === false || Date.now() - entry.fetchedAt <= this.#maxAge;
      return {
        fresh,
        metadata: entry.metadata,
      };
    } catch {
      // A missing or corrupt cache must never make a content build fail.
      return undefined;
    }
  }

  async get(url: string): Promise<LinkMetadata | undefined> {
    const result = await this.lookup(url);
    return result?.fresh ? result.metadata : undefined;
  }

  async set(url: string, metadata: LinkMetadata): Promise<void> {
    await mkdir(this.#directory, { recursive: true });

    const path = this.#path(url);
    const temporaryPath = `${path}.${process.pid}.${randomUUID()}.tmp`;
    const entry: CacheEntry = {
      fetchedAt: Date.now(),
      metadata,
      url,
      version: CACHE_VERSION,
    };

    // Write and rename so another process never observes a partially-written
    // JSON file. Image and favicon bytes are managed by the separate image
    // cache, so this store remains metadata-only.
    try {
      await writeFile(temporaryPath, JSON.stringify(entry, null, 2), "utf8");
      await rename(temporaryPath, path);
    } catch (error) {
      await unlink(temporaryPath).catch(() => undefined);
      throw error;
    }
  }
}

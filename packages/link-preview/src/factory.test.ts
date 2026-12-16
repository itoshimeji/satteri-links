import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import {
  createImageAssetResolver,
  createImageResolver,
  createMetadataResolver,
} from "./factory.ts";
import type { ImageCacheStore } from "./types.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("createMetadataResolver", () => {
  test("uses resolver defaults without requiring transport options", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response("<title>Core defaults</title>", {
        headers: { "content-type": "text/html" },
      }),
    );
    vi.stubGlobal("fetch", fetch);

    const resolveMetadata = createMetadataResolver();
    const metadata = await resolveMetadata(new URL("https://example.com/article"));

    expect(metadata?.title).toBe("Core defaults");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("falls back to expired cached metadata on refresh errors unless staleOnError is false", async () => {
    const directory = await mkdtemp(join(tmpdir(), "link-preview-stale-"));
    temporaryDirectories.push(directory);
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const url = new URL("https://example.com/article");
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        new Response("<title>Initial title</title>", {
          headers: { "content-type": "text/html" },
        }),
      )
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }));

    const resolveWithStale = createMetadataResolver({
      cache: { directory, maxAge: 100 },
      fetch,
    });
    expect((await resolveWithStale(url))?.title).toBe("Initial title");

    now.mockReturnValue(2_000);
    expect((await resolveWithStale(url))?.title).toBe("Initial title");

    const resolveStrict = createMetadataResolver({
      cache: { directory, maxAge: 100, staleOnError: false },
      fetch,
    });
    expect(await resolveStrict(url)).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});

describe("createImageResolver", () => {
  test("applies its per-image byte limit before writing to the store", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(Uint8Array.from([1, 2, 3]), {
        headers: { "content-type": "image/png" },
      }),
    );
    const put = vi.fn().mockResolvedValue({ src: "/cached/image.png" });
    const store: ImageCacheStore = {
      get: vi.fn().mockResolvedValue(undefined),
      put,
    };
    const resolveImage = createImageResolver({ fetch, maxBytes: 2, store });

    const source = "https://example.com/image.png";
    expect(await resolveImage(source)).toBe(source);
    expect(put).not.toHaveBeenCalled();
  });

  test("preserves responsive image attributes and passes kind context to stores", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(
      async () =>
        new Response(Uint8Array.from([1, 2, 3]), {
          headers: { "content-type": "image/png" },
        }),
    );
    const store: ImageCacheStore = {
      get: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockImplementation(async (_url, _image, context) =>
        context?.kind === "favicon"
          ? { src: "/cached/favicon.webp", width: 32, height: 32 }
          : {
              src: "/cached/card-280.webp",
              srcset: "/cached/card-280.webp 280w, /cached/card-560.webp 560w",
              sizes: "(min-width: 768px) 256px, 40vw",
              width: 280,
              height: 140,
            },
      ),
    };
    const resolveAsset = createImageAssetResolver({ fetch, store });
    const source = "https://example.com/shared.png";

    const [thumbnail, favicon] = await Promise.all([
      resolveAsset(source, { kind: "thumbnail" }),
      resolveAsset(source, { kind: "favicon" }),
    ]);

    expect(thumbnail).toEqual({
      src: "/cached/card-280.webp",
      srcset: "/cached/card-280.webp 280w, /cached/card-560.webp 560w",
      sizes: "(min-width: 768px) 256px, 40vw",
      width: 280,
      height: 140,
    });
    expect(favicon).toEqual({
      src: "/cached/favicon.webp",
      width: 32,
      height: 32,
    });
  });
});

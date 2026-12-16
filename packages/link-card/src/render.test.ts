import { describe, expect, test } from "vite-plus/test";
import { renderLinkCard } from "./render.ts";

describe("renderLinkCard", () => {
  test("renders all card fields with stable class names", () => {
    const card = renderLinkCard(
      {
        url: "https://www.example.com/article",
        title: "Example title",
        description: "Example description",
        image: "https://cdn.example.com/card.png",
      },
      {
        shortenUrl: true,
        thumbnail: { position: "right" },
        favicon: true,
        openInNewTab: true,
      },
    );

    expect(card.tagName).toBe("a");
    expect(card.properties).toMatchObject({
      className: ["satteri-link-card"],
      href: "https://www.example.com/article",
      rel: ["noopener", "noreferrer"],
      target: "_blank",
    });
    expect(card.children).toEqual([
      expect.objectContaining({
        tagName: "span",
        properties: { className: ["satteri-link-card__body"] },
        children: [
          expect.objectContaining({
            properties: { className: ["satteri-link-card__title"] },
            children: [{ type: "text", value: "Example title" }],
          }),
          expect.objectContaining({
            properties: { className: ["satteri-link-card__description"] },
            children: [{ type: "text", value: "Example description" }],
          }),
          expect.objectContaining({
            properties: { className: ["satteri-link-card__meta"] },
            children: [
              expect.objectContaining({
                properties: { className: ["satteri-link-card__host"] },
                children: [{ type: "text", value: "www.example.com" }],
              }),
            ],
          }),
        ],
      }),
      expect.objectContaining({
        properties: { className: ["satteri-link-card__media"] },
        children: [
          expect.objectContaining({
            tagName: "img",
            properties: expect.objectContaining({
              className: ["satteri-link-card__image"],
              src: "https://cdn.example.com/card.png",
            }),
          }),
        ],
      }),
    ]);
  });

  test("renders the thumbnail before the body when positioned left", () => {
    const card = renderLinkCard(
      {
        url: "https://www.example.com/article",
        title: "Example title",
        description: "Example description",
        image: "https://cdn.example.com/card.png",
      },
      {
        shortenUrl: true,
        thumbnail: { position: "left" },
        favicon: true,
        openInNewTab: true,
      },
    );

    expect(card.children).toEqual([
      expect.objectContaining({
        properties: {
          className: ["satteri-link-card__media"],
        },
      }),
      expect.objectContaining({
        properties: {
          className: ["satteri-link-card__body"],
        },
      }),
    ]);
  });

  test("does not render the thumbnail when thumbnail is false", () => {
    const card = renderLinkCard(
      {
        url: "https://www.example.com/article",
        title: "Example title",
        description: "Example description",
        image: "https://cdn.example.com/card.png",
      },
      { shortenUrl: true, thumbnail: false, favicon: true, openInNewTab: true },
    );

    expect(card.children).toEqual([
      expect.objectContaining({
        properties: {
          className: ["satteri-link-card__body"],
        },
      }),
    ]);
  });

  test("uses the right position when thumbnail options are empty", () => {
    const card = renderLinkCard(
      {
        url: "https://www.example.com/article",
        title: "Example title",
        image: "https://cdn.example.com/card.png",
      },
      { shortenUrl: true, thumbnail: {}, favicon: true, openInNewTab: true },
    );

    expect(card.children).toEqual([
      expect.objectContaining({
        properties: { className: ["satteri-link-card__body"] },
      }),
      expect.objectContaining({
        properties: { className: ["satteri-link-card__media"] },
      }),
    ]);
  });

  test("renders the full URL when shortenUrl is false", () => {
    const card = renderLinkCard(
      { url: "https://example.com/articles/hello?lang=ja#summary", title: "Example" },
      {
        shortenUrl: false,
        thumbnail: { position: "right" },
        favicon: true,
        openInNewTab: true,
      },
    );

    expect(card.children).toEqual([
      expect.objectContaining({
        children: expect.arrayContaining([
          expect.objectContaining({
            properties: { className: ["satteri-link-card__meta"] },
            children: [
              expect.objectContaining({
                properties: { className: ["satteri-link-card__host"] },
                children: [
                  {
                    type: "text",
                    value: "https://example.com/articles/hello?lang=ja#summary",
                  },
                ],
              }),
            ],
          }),
        ]),
      }),
    ]);
  });

  test("omits optional fields and new-tab attributes when disabled", () => {
    const card = renderLinkCard(
      { url: "https://example.com/", title: "Example" },
      {
        shortenUrl: true,
        thumbnail: { position: "right" },
        favicon: true,
        openInNewTab: false,
      },
    );

    expect(card.properties).not.toHaveProperty("target");
    expect(card.properties).not.toHaveProperty("rel");
    expect(card.children).toHaveLength(1);
    expect(JSON.stringify(card)).not.toContain("satteri-link-card__description");
    expect(JSON.stringify(card)).not.toContain("satteri-link-card__media");
  });

  test("renders a favicon by default and can disable it", () => {
    const metadata = {
      url: "https://example.com/",
      title: "Example",
      favicon: "https://example.com/favicon.ico",
    };

    const withFavicon = renderLinkCard(metadata, {
      shortenUrl: true,
      thumbnail: false,
      favicon: true,
      openInNewTab: true,
    });
    const withoutFavicon = renderLinkCard(metadata, {
      shortenUrl: true,
      thumbnail: false,
      favicon: false,
      openInNewTab: true,
    });

    expect(JSON.stringify(withFavicon)).toContain("satteri-link-card__favicon");
    expect(JSON.stringify(withFavicon)).toContain("https://example.com/favicon.ico");
    expect(JSON.stringify(withFavicon)).toContain('"loading":"lazy"');
    expect(JSON.stringify(withoutFavicon)).not.toContain("satteri-link-card__favicon");
  });

  test("renders responsive image attributes when resolved assets supply them", () => {
    const card = renderLinkCard(
      {
        url: "https://example.com/article",
        title: "Example",
        image: "https://example.com/card.png",
        favicon: "https://example.com/favicon.png",
      },
      {
        shortenUrl: true,
        thumbnail: { position: "right" },
        favicon: true,
        openInNewTab: true,
      },
      {
        image: {
          src: "/optimized/card-280.webp",
          srcset: "/optimized/card-280.webp 280w, /optimized/card-560.webp 560w",
          sizes: "(min-width: 768px) 256px, 40vw",
          width: 280,
          height: 140,
        },
        favicon: {
          src: "/optimized/favicon-32.webp",
          width: 32,
          height: 32,
        },
      },
    );

    const serialized = JSON.stringify(card);
    expect(serialized).toContain('"src":"/optimized/card-280.webp"');
    expect(serialized).toContain(
      '"srcSet":"/optimized/card-280.webp 280w, /optimized/card-560.webp 560w"',
    );
    expect(serialized).toContain('"sizes":"(min-width: 768px) 256px, 40vw"');
    expect(serialized).toContain('"width":280');
    expect(serialized).toContain('"height":140');
    expect(serialized).toContain('"src":"/optimized/favicon-32.webp"');
  });
});

// @ts-check
import mdx from "@astrojs/mdx";
import { satteri, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import { satteriHeadingLink } from "satteri-heading-link";

// https://astro.build/config
export default defineConfig({
  site: "https://satteri-links.hamazaki.me",
  trailingSlash: "always",
  integrations: [mdx(), sitemap()],
  image: {
    // Safe for static builds (`output: "static"`). In SSR/hybrid deployments,
    // restrict `hostname` so `/_image` does not act as an open HTTPS proxy.
    remotePatterns: [{ protocol: "https" }],
  },
  markdown: {
    processor: satteri({
      hastPlugins: [satteriHeadingIdsPlugin(), satteriHeadingLink()],
    }),
    shikiConfig: {
      theme: "github-dark",
    },
  },
});

import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://hellofriend.example",
  vite: {
    server: {
      fs: {
        // data/episodes.json depo kökünde; site ile aynı kaynağı paylaşıyor.
        allow: [".."],
      },
    },
  },
});

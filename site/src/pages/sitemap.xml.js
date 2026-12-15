import data from "../../../data/episodes.json";

const FALLBACK_SITE = "https://hellofriend.example";

const escapeXml = (value) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export async function GET(context) {
  const site = context.site ?? new URL(FALLBACK_SITE);
  const abs = (path) => new URL(path, site).href;

  const pages = [
    { path: "/", priority: "1.0" },
    { path: "/casefiles/", priority: "0.9" },
    ...data.episodes.map((ep) => ({
      path: `/casefiles/${ep.id}/`,
      priority: "0.8",
    })),
    { path: "/lab/", priority: "0.7" },
    { path: "/tr/lab/", priority: "0.6" },
    { path: "/lab/steel-mountain/", priority: "0.8" },
    { path: "/tr/lab/steel-mountain/", priority: "0.6" },
    { path: "/lab/deus-group/", priority: "0.8" },
    { path: "/tr/lab/deus-group/", priority: "0.6" },
    { path: "/lab/hello-friend/", priority: "0.8" },
    { path: "/tr/lab/hello-friend/", priority: "0.6" },
    { path: "/lab/zer0-day/", priority: "0.8" },
    { path: "/tr/lab/zer0-day/", priority: "0.6" },
    { path: "/lab/femtocell/", priority: "0.8" },
    { path: "/tr/lab/femtocell/", priority: "0.6" },
    { path: "/about/", priority: "0.5" },
  ];

  const urls = pages
    .map(
      (page) => `  <url>
    <loc>${escapeXml(abs(page.path))}</loc>
    <lastmod>${data.updated}</lastmod>
    <priority>${page.priority}</priority>
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

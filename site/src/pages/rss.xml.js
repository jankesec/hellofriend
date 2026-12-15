import { getCollection } from "astro:content";

const FALLBACK_SITE = "https://hellofriend.example";
const FEED_TITLE = "hellofriend — casefiles";
const FEED_DESCRIPTION =
  "Sourced security casefiles that turn the attacks in Mr. Robot into real techniques.";

const escapeXml = (value) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export async function GET(context) {
  const site = context.site ?? new URL(FALLBACK_SITE);
  const self = new URL("/rss.xml", site).href;

  const entries = await getCollection("casefiles", ({ data }) => !data.draft);
  const sorted = entries.sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  );

  const items = sorted
    .map((entry) => {
      const link = new URL(`/casefiles/${entry.id}/`, site).href;
      const description = entry.data.description || entry.data.title;
      return [
        "    <item>",
        `      <title>${escapeXml(entry.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${entry.data.date.toUTCString()}</pubDate>`,
        `      <description>${escapeXml(description)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const latest = sorted[0]?.data.date ?? new Date();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(FEED_TITLE)}</title>
    <link>${escapeXml(new URL("/casefiles/", site).href)}</link>
    <description>${escapeXml(FEED_DESCRIPTION)}</description>
    <language>en</language>
    <lastBuildDate>${latest.toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}

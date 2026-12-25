import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  classifyTeluguState,
  cleanNewsSummary,
  extractNewsImage,
  parseTeluguFeedXml,
  dedupeAndSortNews,
  filterByRequestedState,
  getLiveTeluguNews,
  clearTeluguNewsCaches
} = require("../../../.test-dist/telugu-news.js");

test("classifyTeluguState classifies Telugu and English TS/AP keywords accurately", () => {
  assert.equal(classifyTeluguState("హైదరాబాద్ మెట్రో విస్తరణపై రేవంత్ సమీక్ష"), "telangana");
  assert.equal(classifyTeluguState("Warangal textile park expansion"), "telangana");
  assert.equal(classifyTeluguState("అమరావతి రాజధాని పనులపై విజయవాడలో సమావేశం"), "andhra");
  assert.equal(classifyTeluguState("Vizag port hits new cargo record"), "andhra");
  assert.equal(classifyTeluguState("హైదరాబాద్ నుండి విజయవాడకు కొత్త రైలు"), "both");
  assert.equal(classifyTeluguState("తెలుగు సినిమా బాక్సాఫీస్ వసూళ్లు"), "both");
});

test("extractNewsImage supports enclosure, media:content, media:thumbnail, and img src", () => {
  assert.equal(
    extractNewsImage(`<item><enclosure url="https://cdn.example.com/a.jpg" type="image/jpeg" /></item>`),
    "https://cdn.example.com/a.jpg"
  );
  assert.equal(
    extractNewsImage(`<item><media:content url="https://cdn.example.com/sm.jpg" width="320" /><media:content url="https://cdn.example.com/lg.jpg" width="1200" /></item>`),
    "https://cdn.example.com/lg.jpg"
  );
  assert.equal(
    extractNewsImage(`<item><content:encoded><![CDATA[<figure><img src="https://ntvtelugu.com/wp-content/uploads/pic.jpg" /></figure>]]></content:encoded></item>`),
    "https://ntvtelugu.com/wp-content/uploads/pic.jpg"
  );
  assert.equal(extractNewsImage(`<item><description>No photo here</description></item>`), null);
});

test("cleanNewsSummary strips HTML, script tags, and WP ellipsis while preserving Telugu UTF-8", () => {
  const dirty = `<script>alert(1)</script><p>తెలంగాణలో కొత్త పథకం ప్రారంభం [&#8230;]</p> The post Test appeared first on NTV.`;
  const cleaned = cleanNewsSummary(dirty);
  assert.ok(cleaned.includes("తెలంగాణలో కొత్త పథకం ప్రారంభం"));
  assert.ok(!cleaned.includes("<script>"));
  assert.ok(!cleaned.includes("alert(1)"));
  assert.ok(!cleaned.includes("The post"));
});

test("parseTeluguFeedXml normalizes contract, dedupes URLs and near-duplicate titles, sorts newest-first", () => {
  const feed = { url: "https://ntvtelugu.com/feed", source: "NTV Telugu", state: "general" };
  const xml = `
    <rss><channel>
      <item>
        <title>అమరావతిలో కొత్త ఐటీ పార్క్ ప్రారంభం</title>
        <link>https://ntvtelugu.com/story-1.html?utm_source=rss</link>
        <description>విజయవాడ సమీపంలో ఐటీ కంపెనీలు.</description>
        <pubDate>Thu, 24 Dec 2026 10:00:00 GMT</pubDate>
      </item>
      <item>
        <title>హైదరాబాద్ మెట్రో కొత్త మార్గం</title>
        <link>https://ntvtelugu.com/story-2.html</link>
        <description>తెలంగాణ ప్రభుత్వ నిర్ణయం.</description>
        <pubDate>Fri, 25 Dec 2026 10:00:00 GMT</pubDate>
      </item>
      <item>
        <title>అమరావతిలో కొత్త ఐటీ పార్క్ ప్రారంభం</title>
        <link>https://ntvtelugu.com/story-1.html</link>
        <description>Duplicate URL item.</description>
        <pubDate>Fri, 25 Dec 2026 09:00:00 GMT</pubDate>
      </item>
    </channel></rss>
  `;
  const parsed = parseTeluguFeedXml(xml, feed);
  const result = dedupeAndSortNews(parsed);
  assert.equal(result.length, 2);
  assert.equal(result[0].state, "telangana");
  assert.equal(result[1].state, "andhra");
  assert.equal(result[1].url, "https://ntvtelugu.com/story-1.html");
  assert.ok(Date.parse(result[0].publishedAt) > Date.parse(result[1].publishedAt));
  assert.equal(filterByRequestedState(result, "telangana").length, 1);
  assert.equal(filterByRequestedState(result, "andhra").length, 1);
});

test("getLiveTeluguNews drops imageless items, uses 60s cache, gates World News API fallback, and restores stale cache", async () => {
  clearTeluguNewsCaches();
  let calls = 0;
  const mockOkFetch = async (url) => {
    calls++;
    if (String(url).includes("ntvtelugu.com")) {
      return {
        ok: true,
        text: async () => `<rss><channel>
          <item><title>హైదరాబాద్ మెట్రో అప్‌డేట్</title><link>https://ntvtelugu.com/m1</link><description>తెలంగాణ వార్త</description><media:content url="https://cdn.example.com/m1.jpg" width="1200" /><pubDate>Fri, 25 Dec 2026 12:00:00 GMT</pubDate></item>
          <item><title>హైదరాబాద్ ఫోటో లేని వార్త</title><link>https://ntvtelugu.com/no-img</link><description>తెలంగాణ వార్త</description><pubDate>Fri, 25 Dec 2026 12:05:00 GMT</pubDate></item>
        </channel></rss>`
      };
    }
    if (String(url).includes("worldnewsapi.com")) {
      throw new Error("Fallback must NOT be called when primary RSS succeeds");
    }
    return { ok: false, status: 404, text: async () => "" };
  };

  const t0 = Date.UTC(2026, 11, 25, 12, 0, 0);
  const first = await getLiveTeluguNews("telangana", 10, {
    fetchFn: mockOkFetch,
    worldNewsApiKey: "test-key",
    now: t0
  });
  assert.equal(first.ok, true);
  assert.equal(first.sourceType, "rss");
  assert.equal(first.attribution, null);
  assert.equal(first.articles.length, 1, "Imageless item must be filtered out");
  assert.equal(first.articles[0].image, "https://cdn.example.com/m1.jpg");
  const callsAfterFirst = calls;

  // Within 60-second TTL: cache hit, zero extra upstream calls
  const second = await getLiveTeluguNews("telangana", 10, {
    fetchFn: mockOkFetch,
    worldNewsApiKey: "test-key",
    now: t0 + 30_000
  });
  assert.equal(second.ok, true);
  assert.equal(calls, callsAfterFirst);

  // When all primary feeds fail after 60s TTL: serve stale cache if no fallback returns
  const staleRes = await getLiveTeluguNews("telangana", 10, {
    fetchFn: async () => ({ ok: false, status: 500, text: async () => "" }),
    worldNewsApiKey: "",
    now: t0 + 75_000
  });
  assert.equal(staleRes.ok, true);
  assert.equal(staleRes.sourceType, "cache");
  assert.equal(staleRes.stale, true);

  // Fresh state with all primary failing + WORLD_NEWS_API_KEY configured -> fallback with attribution
  clearTeluguNewsCaches();
  let fbCalls = 0;
  const fbRes = await getLiveTeluguNews("andhra", 10, {
    fetchFn: async (url) => {
      if (String(url).includes("worldnewsapi.com")) {
        fbCalls++;
        return {
          ok: true,
          json: async () => ({
            news: [
              {
                id: 99,
                title: "ఆంధ్రప్రదేశ్ తాజా వార్త",
                summary: "అమరావతి అప్‌డేట్",
                url: "https://example.com/ap-1",
                image: "https://example.com/ap.jpg",
                publish_date: "2026-12-25 11:00:00"
              }
            ]
          })
        };
      }
      return { ok: false, status: 503, text: async () => "" };
    },
    worldNewsApiKey: "fake-key",
    now: t0
  });
  assert.equal(fbRes.ok, true);
  assert.equal(fbRes.sourceType, "fallback");
  assert.equal(fbRes.attribution?.url, "https://worldnewsapi.com");
  assert.equal(fbCalls, 1);

  // After primary 3-min TTL expires, World News API 30-min cache prevents re-billing
  await getLiveTeluguNews("andhra", 10, {
    fetchFn: async (url) => {
      if (String(url).includes("worldnewsapi.com")) {
        fbCalls++;
        return { ok: true, json: async () => ({ news: [] }) };
      }
      return { ok: false, status: 503, text: async () => "" };
    },
    worldNewsApiKey: "fake-key",
    now: t0 + 5 * 60_000
  });
  assert.equal(fbCalls, 1, "Fallback response must stay cached for 30 minutes");
});

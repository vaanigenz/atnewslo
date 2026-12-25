import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  parseRssItems,
  extractImageUrl,
  decodeHtmlEntities
} = require("../../../.test-dist/rss-parser.js");
const {
  canTransitionStatus,
  isAuthorizedEditorRole,
  headlineSimilarity
} = require("../../../.test-dist/editorial-guards.js");

const { isValidMandalId } = require("../../../.test-dist/markapur-data.js");

const SAMPLE_HINDU_FEED = {
  url: "https://www.thehindu.com/news/national/andhra-pradesh/feeder/default.rss",
  sourceName: "The Hindu (AP)",
  sourceType: "partner_rss",
  scope: "state",
  category: "Civic"
};

test("parseRssItems parses The Hindu media:content photo and decodes entities", () => {
  const xml = `
    <rss><channel>
      <item>
        <title><![CDATA[Markapuram water &amp; road works reviewed &#8212; Officials]]></title>
        <link>https://www.thehindu.com/example/story-1.ece</link>
        <description><![CDATA[Officials reviewed pipelines across Markapuram &amp; Cumbum mandals.]]></description>
        <media:content url="https://th-i.thgim.com/public/news/photo1.jpg" medium="image" />
      </item>
      <item>
        <title><![CDATA[Markapuram water &amp; road works reviewed &#8212; Officials]]></title>
        <link>https://www.thehindu.com/example/story-1-dup.ece</link>
        <description>Duplicate headline should be skipped</description>
      </item>
    </channel></rss>
  `;
  const items = parseRssItems(xml, SAMPLE_HINDU_FEED, 8);
  assert.equal(items.length, 1, "Duplicate headline must be skipped");
  assert.equal(items[0].title, "Markapuram water & road works reviewed — Officials");
  assert.equal(items[0].imageUrl, "https://th-i.thgim.com/public/news/photo1.jpg");
  assert.equal(items[0].mandalId, "markapuram");
  assert.equal(items[0].scope, "local", "Matched Markapur mandal should auto-scope local");
});

test("parseRssItems preserves Telugu Unicode headlines and handles missing images", () => {
  const xml = `
    <rss><channel>
      <item>
        <title>మార్కాపురం జిల్లాలో తాగునీటి సరఫరాపై సమీక్ష</title>
        <link>https://telugu.news18.com/example-te.html</link>
        <description>కనిగిరి మరియు గిద్దలూరు ప్రాంతాల్లో అధికారుల తనిఖీలు.</description>
      </item>
    </channel></rss>
  `;
  const feed = { ...SAMPLE_HINDU_FEED, sourceName: "News18 Telugu (AP)" };
  const items = parseRssItems(xml, feed, 8);
  assert.equal(items.length, 1);
  assert.ok(items[0].title.includes("మార్కాపురం"));
  assert.equal(items[0].imageUrl, null, "Missing image should stay null (no fake stock photo)");
  assert.equal(items[0].mandalId, "markapuram");
});

test("extractImageUrl decodes img src inside description HTML", () => {
  const block = `<item><description><![CDATA[<img src="https://cdn.example.com/a.jpg?w=800&amp;q=80" /> text]]></description></item>`;
  assert.equal(extractImageUrl(block), "https://cdn.example.com/a.jpg?w=800&q=80");
});

test("decodeHtmlEntities handles named, decimal, and hex entities", () => {
  assert.equal(decodeHtmlEntities("AT&amp;NewsLo &quot;Live&quot; &#39;ok&#39; &#x2013; AP"), `AT&NewsLo "Live" 'ok' – AP`);
});

test("All review paths require L2 before publishing", () => {
  for (const from of ["draft", "submitted", "l1_verified", "rejected", "taken_down", "constructor"])
    assert.equal(canTransitionStatus(from, "published"), false);
  assert.equal(canTransitionStatus("l2_verified", "published"), true);
});

test("isValidMandalId blocks PostgREST filter injection strings", () => {
  assert.equal(isValidMandalId("all"), true);
  assert.equal(isValidMandalId("markapuram"), true);
  assert.equal(isValidMandalId("pedda-araveedu"), true);
  assert.equal(isValidMandalId("cs-puram"), true);
  assert.equal(isValidMandalId("all,mandal_id.neq.x"), false);
  assert.equal(isValidMandalId("markapuram;drop table"), false);
  assert.equal(isValidMandalId("Markapuram"), false);
  assert.equal(isValidMandalId("not-a-mandal"), false);
  assert.equal(isValidMandalId(""), false);
});

test("headlineSimilarity catches duplicate reporter headlines and ignores unrelated ones", () => {
  const dup = headlineSimilarity(
    "Drinking water pipeline repaired in Markapuram ward 14",
    "Markapuram ward 14 drinking water pipeline repair completed"
  );
  const diff = headlineSimilarity(
    "Drinking water pipeline repaired in Markapuram ward 14",
    "Global tech firms adopt new AI guidelines"
  );
  assert.ok(dup >= 0.42, `Expected duplicate score >= 0.42, got ${dup}`);
  assert.ok(diff < 0.2, `Expected unrelated score < 0.2, got ${diff}`);
});

test("isAuthorizedEditorRole permits only editorial/admin roles", () => {
  assert.equal(isAuthorizedEditorRole("admin"), true);
  assert.equal(isAuthorizedEditorRole("chief_editor"), true);
  assert.equal(isAuthorizedEditorRole("senior_editor"), true);
  assert.equal(isAuthorizedEditorRole("sub_editor"), true);
  assert.equal(isAuthorizedEditorRole("reporter"), false);
  assert.equal(isAuthorizedEditorRole("reader"), false);
  assert.equal(isAuthorizedEditorRole(null), false);
  assert.equal(isAuthorizedEditorRole(undefined), false);
});

test("Manual review permits sequential checks and rejection", () => {
  assert.ok(canTransitionStatus("submitted", "l1_verified"));
  assert.ok(canTransitionStatus("l1_verified", "l2_verified"));
  assert.ok(canTransitionStatus("l2_verified", "rejected"));
});

test("Regional feeds retain their state and national feeds remain separate",()=>{
 const {PUBLIC_FEEDS}=require("../../../.test-dist/rss-parser.js");
 for(const feed of PUBLIC_FEEDS){
  const [a]=parseRssItems("<rss><item><title>Weekly education bulletin</title></item></rss>",feed);
  assert.equal(a.scope,feed.scope);
  assert.equal(a.stateId,feed.scope==="state"?(/Telangana|Hyderabad/.test(feed.sourceName)?"ts":"ap"):undefined);
 }
});
test("Editorial stages cannot jump, reopen a withdrawn story or skip L1",()=>{
 assert.equal(canTransitionStatus("submitted","l2_verified"),false);
 assert.equal(canTransitionStatus("submitted","published"),false);
 assert.equal(canTransitionStatus("taken_down","published"),false);
 assert.equal(canTransitionStatus("published","taken_down"),true);
});

test("External district links are recent, attributed, relevant and unique",()=>{
 const {districtLinks}=require("../../../.test-dist/rss-parser.js");
 const now=Date.UTC(2026,11,25);
 const item='<item><title>మార్కాపురం జిల్లా విద్యా ప్రదర్శన - HMTV</title><source url="https://www.hmtvlive.com">HMTV</source><link>https://news.google.com/rss/articles/abc?oc=5</link><pubDate>Thu, 24 Dec 2026 12:00:00 GMT</pubDate></item>';
 assert.equal(districtLinks(item+item,now).length,1);
 assert.equal(districtLinks(item,now)[0].headline,"మార్కాపురం జిల్లా విద్యా ప్రదర్శన");
 for(const bad of [item.replace("news.google.com","news.google.com.invalid"),item.replace("www.hmtvlive.com","x.net"),item.replace("మార్కాపురం","ఢిల్లీ"),item.replace("ప్రదర్శన","హత్య"),item.replace("2026","2027")])assert.equal(districtLinks(bad,now).length,0);
 assert.equal(districtLinks(item,now+8*86400000).length,0);
});
test("Importer reads source dates and detects sensitive subjects without a model",()=>{
 const {reviewFlag}=require("../../../.test-dist/rss-parser.js");
 const [item]=parseRssItems('<item><title>District library opening</title><pubDate><![CDATA[Thu, 24 Dec 2026 12:00:00 GMT]]></pubDate></item>', SAMPLE_HINDU_FEED);
 assert.equal(item.publishedAt,"2026-12-24T12:00:00.000Z");
 for(const headline of ["Police investigate fraud","ఆరోగ్య సమస్యలు","ఎన్నికలు","POCSO court"]) assert.notEqual(reviewFlag(headline),"normal");
});

test("Telugu editions require both fields, including when English is saved in the Telugu column",()=>{
  const {isTelugu,teluguReady}=require("../../../.test-dist/telugu.js");
  const headline="విశాఖలో క్రిస్మస్ వంటల సందడి";
  const body="ఓ కుటుంబంలో పండుగ సంప్రదాయాలు";
  assert.equal(teluguReady(headline,body),true);
  for (const invalid of ["",null,"Christmas traditions","English with ఒక్కటి","2026 · 25%","మార్కాపురం District"]) {
    assert.equal(teluguReady(invalid,body),false);
    assert.equal(teluguReady(headline,invalid),false);
  }
  assert.equal(isTelugu("టీవీ9 · రూ. 1,500"),true);
});
test("District headlines and publisher labels use Telugu script",()=>{
  const {districtHeadline,teluguName}=require("../../../.test-dist/telugu.js");
  assert.equal(districtHeadline("Markapuram: జిల్లా విశేషాలు"),"జిల్లా విశేషాలు");
  assert.equal(districtHeadline("Markapuram district news"),undefined);
  assert.equal(teluguName("The Hindu (Visakhapatnam)"),"ది హిందూ (విశాఖపట్నం)");
  assert.equal(teluguName("HMTV"),"హెచ్‌ఎంటీవీ");
});

test("District photos use the matching publisher, title, hour and approved host",()=>{
 const {attachPublisherPhotos}=require("../../../.test-dist/rss-parser.js");
 const row={headline:"Markapuram: మార్కాపురం జిల్లా వార్త",published:"2026-12-24T14:40:35.000Z",outlet:"HMTV",url:"https://news.google.com/rss/articles/abc"};
 const path="/telugu-news/ongole/local-news-123";
 const photo="https://assets.hmtvlive.com/h-upload/2026/12/24/123-news.webp";
 const html=`<div class="tp-list-wrapper"><a href="${path}" class="tp-list-anchor"><img data-src='${photo}'/></a><span data-datestring="2026-12-24 14:40:35"></span><h2 class="news-title"><a href="${path}">${row.headline}</a></h2></div>`;
 assert.equal(attachPublisherPhotos([row],[html])[0].imageUrl,photo);
 for(const block of [html.replace("assets.hmtvlive.com","invalid.example"),html.replace("14:40","10:40"),html.replace("జిల్లా","ఇతర"),html.replace(path,"/other")])
 assert.deepEqual(attachPublisherPhotos([row],[block]),[row]);
 assert.equal(attachPublisherPhotos([{...row,outlet:"Other"}],[html])[0].imageUrl,undefined);
});

test("video-feeds extracts YouTube IDs and builds privacy-safe embed URLs", () => {
  const { extractYouTubeId, toYouTubeEmbedUrl, parseYouTubeFeedXml, YOUTUBE_NEWS_CHANNELS } =
    require("../../../.test-dist/video-feeds.js");

  assert.equal(extractYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeId("https://example.com/clip.mp4"), null);

  const embed = toYouTubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ", true);
  assert.ok(embed.startsWith("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?"));
  assert.ok(embed.includes("autoplay=1"));
  assert.equal(toYouTubeEmbedUrl("https://example.com/clip.mp4"), null);

  const xml = `
    <feed>
      <entry>
        <yt:videoId>abc123DEF45</yt:videoId>
        <title><![CDATA[AP &amp; Telangana Breaking Bulletin]]></title>
        <published>2026-12-25T10:00:00+00:00</published>
      </entry>
      <entry>
        <yt:videoId>abc123DEF45</yt:videoId>
        <title>Duplicate should be skipped</title>
        <published>2026-12-25T10:01:00+00:00</published>
      </entry>
    </feed>
  `;
  const parsed = parseYouTubeFeedXml(xml, YOUTUBE_NEWS_CHANNELS[0], 5);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, "AP & Telangana Breaking Bulletin");
  assert.equal(parsed[0].channel, "TV9 Telugu");
  assert.equal(parsed[0].thumbnail, "https://i.ytimg.com/vi/abc123DEF45/hqdefault.jpg");
});

test("video-feeds validates channel IDs, derives Shorts playlists, and ranks own reels first", () => {
  const { isValidYouTubeChannelId, toYouTubeShortsPlaylistId, rankTrendingVideos } =
    require("../../../.test-dist/video-feeds.js");

  assert.equal(isValidYouTubeChannelId("UCJi8M0hRKjz8SLPvJKEVTOg"), true);
  assert.equal(isValidYouTubeChannelId("UCshort"), false);
  assert.equal(isValidYouTubeChannelId("XXJi8M0hRKjz8SLPvJKEVTOg"), false);
  assert.equal(toYouTubeShortsPlaylistId("UCPXTXMecYqnRKNdqdVOGSFg"), "UUSHPXTXMecYqnRKNdqdVOGSFg");

  const ranked = rankTrendingVideos([
    {
      id: "ext-new",
      youtubeId: "abc123DEF45",
      title: "External newer",
      channel: "TV9",
      channelTe: "TV9",
      region: "india",
      thumbnail: "",
      embedUrl: "",
      watchUrl: "",
      publishedAt: "2026-12-25T12:00:00Z",
      sourceKind: "external",
      playType: "youtube",
      mediaUrl: "",
      trustTier: "broadcaster"
    },
    {
      id: "own-low",
      youtubeId: "",
      title: "Own older low views",
      channel: "AT@NewsLo",
      channelTe: "AT@NewsLo",
      region: "ap",
      thumbnail: "",
      embedUrl: "",
      watchUrl: "",
      publishedAt: "2026-12-24T10:00:00Z",
      sourceKind: "own",
      playType: "direct_mp4",
      mediaUrl: "https://cdn.example.com/a.mp4",
      trustTier: "original",
      views: 10
    },
    {
      id: "own-high",
      youtubeId: "",
      title: "Own trending",
      channel: "AT@NewsLo",
      channelTe: "AT@NewsLo",
      region: "ap",
      thumbnail: "",
      embedUrl: "",
      watchUrl: "",
      publishedAt: "2026-12-24T09:00:00Z",
      sourceKind: "own",
      playType: "direct_mp4",
      mediaUrl: "https://cdn.example.com/b.mp4",
      trustTier: "original",
      views: 500
    }
  ]);

  assert.deepEqual(ranked.map((v) => v.id), ["own-high", "own-low", "ext-new"]);
});

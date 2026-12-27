import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { findMandalsByPincode, isValidIndianPincode, MARKAPUR_MANDALS, MANDAL_PINCODES } = require("../../../.test-dist/markapur-data.js");
const { normalizeIndianPhone, isLiveCricketMatch, cricketMatchProgressScore, parseCricinfoLiveRss, localizeCricketTextTe, hasEnglishHeadline, hasTeluguScript, needsTranslation, applyTranslationOverlay, countUnreadStories, filterUnreadStories, isValidReporterIdCode, initialSignupRole, isSafeExternalUrl, isSafeHttpsUrl, isAllowedCsrfOrigin } = require("../../../.test-dist/editorial-guards.js");
const { classifyTeluguState } = require("../../../.test-dist/telugu-news.js");
const { newsTopics } = require("../../../.test-dist/telugu.js");
const { attachPublisherPhotos, hasMismatchedPublisherUrl } = require("../../../.test-dist/rss-parser.js");

test("BUG-05: 523333 maps to Cumbum and all 21 mandals have valid India Post PIN codes", () => {
  assert.equal(isValidIndianPincode("523333"), true);
  assert.equal(isValidIndianPincode("523316"), true);
  assert.equal(isValidIndianPincode("000000"), false);
  assert.equal(isValidIndianPincode("52333"), false);
  assert.equal(isValidIndianPincode("abcdef"), false);

  const cumbum = findMandalsByPincode("523333");
  assert.equal(cumbum.length, 1);
  assert.equal(cumbum[0].id, "cumbum");

  const markapuram = findMandalsByPincode("523316");
  assert.equal(markapuram.length, 1);
  assert.equal(markapuram[0].id, "markapuram");

  for (const m of MARKAPUR_MANDALS) {
    const pins = MANDAL_PINCODES[m.id] || [];
    assert.ok(pins.length >= 1, `Missing PIN for mandal ${m.id}`);
    for (const p of pins) assert.equal(isValidIndianPincode(p), true, `Invalid PIN ${p} for ${m.id}`);
  }
});

test("BUG-06: LB Nagar / Hyderabad stories classify strictly as telangana, never andhra", () => {
  assert.equal(
    classifyTeluguState("LB Nagar: బస్తీల్లోకే ఎమ్మెల్యే.. కొత్తపేటలో సుధీర్ రెడ్డి 'బస్తీ నిద్ర'! https://www.hmtvlive.com/telugu-news/hyderabad/lb-nagar-mla-230001"),
    "telangana",
  );
  assert.equal(classifyTeluguState("ఎల్బీనగర్ కొత్తపేట డివిజన్‌లో పర్యటించిన ఎమ్మెల్యే"), "telangana");
  assert.equal(classifyTeluguState("విజయవాడలో కొత్త రోడ్డు పనులు https://www.hmtvlive.com/telugu-news/andhra-pradesh/vijayawada-123"), "andhra");
  assert.equal(classifyTeluguState("నేటి బంగారం వెండి ధరలు ఎలా ఉన్నాయంటే"), "both");
});

test("BUG-07: normalizeIndianPhone rejects alphabetic/invalid inputs and normalizes valid Indian numbers", () => {
  assert.equal(normalizeIndianPhone("abcdefghij"), null);
  assert.equal(normalizeIndianPhone("12345"), null);
  assert.equal(normalizeIndianPhone("5123456789"), null);
  assert.equal(normalizeIndianPhone("98765abc10"), null);
  assert.equal(normalizeIndianPhone("+1 555 123 4567"), null);

  assert.equal(normalizeIndianPhone("9876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("09876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("91-9876543210"), "+919876543210");
});

test("BUG-09: Telugu category dictionary includes Business, Politics, Sports, Entertainment", () => {
  assert.equal(newsTopics.Business, "వ్యాపారం");
  assert.equal(newsTopics.Politics, "రాజకీయం");
  assert.equal(newsTopics.Sports, "క్రీడలు");
  assert.equal(newsTopics.Entertainment, "సినిమా");
});

test("BUG-10: contradictory Guntur URL slug is NOT attached to a Markapuram headline", () => {
  const badUrl = "https://www.hmtvlive.com/telugu-news/guntur/plants-drying-up-due-to-neglect-at-guntur-ggh-premises-228076";
  assert.equal(hasMismatchedPublisherUrl(badUrl, "markapuram"), true);
  assert.equal(
    hasMismatchedPublisherUrl(
      "https://www.hmtvlive.com/telugu-news/ongole/markapuram-municipal-chairman-donates-for-ayyappa-annadanam-230399",
      "markapuram",
    ),
    false,
  );

  const googleUrl = "https://news.google.com/rss/articles/CBMiTEST_MARKAPURAM";
  const hmtvPage = `<div class="tp-list-wrapper"><a href="/telugu-news/guntur/plants-drying-up-due-to-neglect-at-guntur-ggh-premises-228076" class="tp-list-anchor"><img data-src='https://assets.hmtvlive.com/h-upload/2026/12/20/507111-markapuram-96.webp'/></a><span data-datestring="2026-12-20 12:09:44"></span><h2 class="news-title"><a href="/telugu-news/guntur/plants-drying-up-due-to-neglect-at-guntur-ggh-premises-228076">Markapuram: డాక్టర్ మన్నే రవీంద్రను కలిసిన మార్కాపురం జెడ్పీ చైర్మన్ కందుల రామిరెడ్డి!</a></h2></div>`;
  const [result] = attachPublisherPhotos(
    [
      {
        headline: "Markapuram: డాక్టర్ మన్నే రవీంద్రను కలిసిన మార్కాపురం జెడ్పీ చైర్మన్ కందుల రామిరెడ్డి!",
        outlet: "HMTV",
        url: googleUrl,
        published: "2026-12-20T12:09:44.000Z",
        mandal: "markapuram",
      },
    ],
    [hmtvPage],
  );
  assert.equal(result.url, googleUrl);
  assert.equal(result.imageUrl, "https://assets.hmtvlive.com/h-upload/2026/12/20/507111-markapuram-96.webp");
});

test("Item 1: isLiveCricketMatch allows only actively live matches with score or live status", () => {
  assert.equal(
    isLiveCricketMatch({
      matchStarted: true,
      matchEnded: false,
      status: "IND 142/3 (16.2) · Need 38 runs in 22 balls",
      score: [{ r: 142, w: 3, o: 16.2 }],
    }),
    true,
  );
  assert.equal(
    isLiveCricketMatch({
      matchStarted: true,
      matchEnded: true,
      status: "Andhra won by 1 run",
      score: [{ r: 287, w: 8, o: 50 }],
    }),
    false,
  );
  assert.equal(
    isLiveCricketMatch({
      matchStarted: true,
      matchEnded: false,
      status: "Match abandoned due to rain",
      score: [],
    }),
    false,
  );
  assert.equal(
    isLiveCricketMatch({
      matchStarted: false,
      matchEnded: false,
      status: "Starts at 7:30 PM IST",
      score: [],
    }),
    false,
  );
});

test("Cricket anti-regression: further-progressed 2nd-innings score beats stale Innings Break shard", () => {
  const staleBreak = {
    matchStarted: true,
    matchEnded: false,
    status: "Innings Break",
    score: [{ r: 70, w: 8, o: 9 }],
  };
  const fresherChase = {
    matchStarted: true,
    matchEnded: false,
    status: "Maharashtra Super Strikers need 58 runs in 49 balls",
    score: [
      { r: 70, w: 8, o: 9 },
      { r: 13, w: 1, o: 0.5 },
    ],
  };
  const laterInnings = {
    matchStarted: true,
    matchEnded: false,
    status: "Maharashtra Super Strikers need 40 runs in 30 balls",
    score: [
      { r: 70, w: 8, o: 9 },
      { r: 31, w: 2, o: 4.0 },
    ],
  };
  assert.ok(cricketMatchProgressScore(fresherChase) > cricketMatchProgressScore(staleBreak));
  assert.ok(cricketMatchProgressScore(laterInnings) > cricketMatchProgressScore(fresherChase));
});

test("parseCricinfoLiveRss prioritizes live India matches and filters chased/upcoming matches", () => {
  const sample = `<?xml version="1.0" encoding="UTF-8" ?>
  <rss version="2.0"><channel>
    <item><title>Perth Scorchers 148/8 * v Melbourne Stars 179/9 </title><link>http://www.cricinfo.com/ci/engine/match/1545510.html</link></item>
    <item><title>Ahmedabad Lions 74/8  v Falcon Risers Hyderabad 76/5 *</title><link>http://www.cricinfo.com/ci/engine/match/1564802.html</link></item>
    <item><title>South Africa Women 157/9  v India Women 0 *</title><link>http://www.cricinfo.com/ci/engine/match/1548868.html</link></item>
    <item><title>Sydney Thunder v Melbourne Renegades</title><link>http://www.cricinfo.com/ci/engine/match/1545511.html</link></item>
    <item><title>India 310/5 &amp; 45/1 * v Australia 280/10</title><link>http://www.cricinfo.com/ci/engine/match/1999999.html</link></item>
  </channel></rss>`;
  const parsed = parseCricinfoLiveRss(sample);
  // Upcoming Sydney Thunder excluded
  assert.equal(parsed.some((m) => m.name.includes("Sydney Thunder")), false);
  // Chased match marked not live
  const chased = parsed.find((m) => m.name.includes("Falcon Risers Hyderabad"));
  assert.equal(chased?.isLive, false);
  // Live India matches ranked at the top (India Women scores higher due to Women + South Africa priority)
  assert.equal(parsed[0].isLive, true);
  assert.ok(parsed[0].name.includes("India Women"));
  assert.equal(parsed[1].isLive, true);
  assert.ok(parsed[1].name.includes("India"));
  // Multi-innings Test match stays live
  assert.equal(parsed.find((m) => m.id === "cricinfo-1999999")?.isLive, true);
});

test("Items 4 & 5: unread count and filtering accurately exclude read DB and live RSS press: stories", () => {
  const stories = [
    { id: "db-1" },
    { id: "live-abc" },
    { id: "live-def" },
    { id: "db-2" },
  ];
  assert.equal(countUnreadStories(stories, []), 4);
  assert.equal(countUnreadStories(stories, ["live-abc"]), 3);
  assert.equal(countUnreadStories(stories, ["live-abc", "db-1"]), 2);

  const filtered = filterUnreadStories(stories, new Set(["live-abc", "db-1"]));
  assert.deepEqual(filtered.map((s) => s.id), ["live-def", "db-2"]);

  const keepActive = filterUnreadStories(stories, new Set(["live-abc", "db-1"]), "live-abc");
  assert.deepEqual(keepActive.map((s) => s.id), ["live-abc", "live-def", "db-2"]);
});

test("Reporter verification: ID code validation & signup never auto-grants elevated role", () => {
  assert.equal(isValidReporterIdCode("AP-PRK-2026-104"), true);
  assert.equal(isValidReporterIdCode("PC/2026/88"), true);
  assert.equal(isValidReporterIdCode("ab"), false);
  assert.equal(isValidReporterIdCode("bad id with spaces"), false);
  assert.equal(isValidReporterIdCode("<script>"), false);

  // Critical security invariant: self-service signup always starts as "reader"
  assert.equal(initialSignupRole("reporter"), "reader");
  assert.equal(initialSignupRole("admin"), "reader");
  assert.equal(initialSignupRole("citizen"), "reader");
  assert.equal(initialSignupRole(undefined), "reader");
});

test("localizeCricketTextTe translates teams and statuses cleanly into Telugu", () => {
  assert.equal(
    localizeCricketTextTe("South Africa Women 157/9 v India Women 17/1*"),
    "దక్షిణాఫ్రికా మహిళలు 157/9 v భారత మహిళలు 17/1*",
  );
  assert.equal(
    localizeCricketTextTe("Andhra Warriors — Innings Break"),
    "ఆంధ్ర వారియర్స్ — ఇన్నింగ్స్ విరామం",
  );
  assert.equal(
    localizeCricketTextTe("Maharashtra need 58 runs in 49 balls"),
    "Maharashtra 49 బంతుల్లో 58 పరుగులు అవసరం",
  );
});

test("hasEnglishHeadline keeps genuine English articles and detects Telugu headlines", () => {
  assert.equal(hasEnglishHeadline({ titleEn: "Shafali Verma leads India Women to victory in 1st T20I" }), true);
  assert.equal(hasEnglishHeadline({ titleEn: "IND W vs SA W: భారత్–దక్షిణాఫ్రికా తొలి టీ20" }), false);
  assert.equal(hasEnglishHeadline({ titleEn: "సైబర్ దాడి ముప్పు" }), false);
  assert.equal(hasEnglishHeadline({ titleEn: "" }), false);
});

test("needsTranslation and applyTranslationOverlay keep exact same story across TE and EN", () => {
  const teOnlyPress = {
    id: "press-hmtv-1",
    titleEn: "మార్కాపురంలో కొత్త రోడ్డు పనులు ప్రారంభం",
    titleTe: "మార్కాపురంలో కొత్త రోడ్డు పనులు ప్రారంభం",
    summaryEn: "Local report published by HMTV.",
    summaryTe: "హెచ్‌ఎంటీవీ ద్వారా ప్రచురితమైన స్థానిక వార్త.",
    imageUrl: "https://example.com/a.jpg",
    sourceUrl: "https://example.com/story",
  };
  assert.equal(hasTeluguScript(teOnlyPress.titleTe), true);
  assert.equal(hasTeluguScript("Markapuram road works begin"), false);
  assert.equal(needsTranslation(teOnlyPress, "en"), true);
  assert.equal(needsTranslation(teOnlyPress, "te"), false);

  const overlaidEn = applyTranslationOverlay(teOnlyPress, "en", {
    "en:press-hmtv-1": { title: "New road works begin in Markapuram" },
  });
  assert.equal(overlaidEn.id, teOnlyPress.id);
  assert.equal(overlaidEn.imageUrl, teOnlyPress.imageUrl);
  assert.equal(overlaidEn.sourceUrl, teOnlyPress.sourceUrl);
  assert.equal(overlaidEn.titleEn, "New road works begin in Markapuram");
  assert.equal(overlaidEn.summaryEn, "Local report published by HMTV.");

  const enOnly = {
    id: "db-2",
    titleEn: "Heavy rain forecast for Prakasam district",
    titleTe: "Heavy rain forecast for Prakasam district",
    summaryEn: "IMD issued a yellow alert for coastal and nearby districts.",
    summaryTe: "",
  };
  assert.equal(needsTranslation(enOnly, "en"), false);
  assert.equal(needsTranslation(enOnly, "te"), true);
  const overlaidTe = applyTranslationOverlay(enOnly, "te", {
    "te:db-2": { title: "ప్రకాశం జిల్లాలో భారీ వర్ష సూచన", summary: "IMD ఎల్లో అలర్ట్ జారీ చేసింది." },
  });
  assert.equal(overlaidTe.id, enOnly.id);
  assert.equal(overlaidTe.titleTe, "ప్రకాశం జిల్లాలో భారీ వర్ష సూచన");
  assert.equal(overlaidTe.summaryTe, "IMD ఎల్లో అలర్ట్ జారీ చేసింది.");
});

test("Security guards: SSRF, HTTPS-only media URLs, and CSRF origin checks", () => {
  assert.equal(isSafeExternalUrl("https://www.thehindu.com/news"), true);
  assert.equal(isSafeExternalUrl("http://127.0.0.1/admin"), false);
  assert.equal(isSafeExternalUrl("http://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isSafeExternalUrl("http://10.0.0.5/x"), false);
  assert.equal(isSafeExternalUrl("http://192.168.1.1/"), false);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalUrl("https://user:pass@example.com"), false);

  assert.equal(isSafeHttpsUrl("https://cdn.example.com/photo.webp"), true);
  assert.equal(isSafeHttpsUrl("http://cdn.example.com/photo.webp"), false);
  assert.equal(isSafeHttpsUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpsUrl("data:text/html,<script>alert(1)</script>"), false);

  assert.equal(isAllowedCsrfOrigin("https://atnewslo.vercel.app", "atnewslo.vercel.app"), true);
  assert.equal(isAllowedCsrfOrigin("https://evil.example", "atnewslo.vercel.app"), false);
  assert.equal(isAllowedCsrfOrigin(null, "atnewslo.vercel.app"), true);
});

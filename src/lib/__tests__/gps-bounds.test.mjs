import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  haversineKm,
  findNearestMarkapurMandal,
  suggestOutsideRegion,
} = require("../../../.test-dist/markapur-data.js");

test("GPS bounds detect Markapuram & Cumbum and reject Hyderabad", () => {
  const mkp = findNearestMarkapurMandal(15.7351, 79.2704, 55);
  assert.ok(mkp);
  assert.equal(mkp.mandal.id, "markapuram");
  assert.ok(mkp.distanceKm < 1);

  const cumbum = findNearestMarkapurMandal(15.5819, 79.1112, 55);
  assert.ok(cumbum);
  assert.equal(cumbum.mandal.id, "cumbum");
  assert.ok(cumbum.distanceKm < 1);

  // Hyderabad (~200 km away) must NEVER be mapped to Pullalacheruvu or any Markapuram mandal!
  const hyd = findNearestMarkapurMandal(17.385, 78.4867, 55);
  assert.equal(hyd, null);
  assert.equal(suggestOutsideRegion(17.385, 78.4867), "ts");
  assert.ok(haversineKm(17.385, 78.4867, 15.7351, 79.2704) > 180);

  // Vijayawada (~160 km away) -> outside Markapuram, suggest AP
  assert.equal(findNearestMarkapurMandal(16.5062, 80.648, 55), null);
  assert.equal(suggestOutsideRegion(16.5062, 80.648), "ap");

  // Delhi -> outside, suggest India
  assert.equal(findNearestMarkapurMandal(28.6139, 77.209, 55), null);
  assert.equal(suggestOutsideRegion(28.6139, 77.209), "india");
});

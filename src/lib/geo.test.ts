import test from "node:test";
import assert from "node:assert/strict";
import { formatDistance, haversineKm } from "./geo";

test("haversineKm returns zero for identical points", () => {
  const point = { latitude: 28.6139, longitude: 77.209 };
  assert.equal(haversineKm(point, point), 0);
});

test("haversineKm estimates Delhi to Mumbai within tolerance", () => {
  const delhi = { latitude: 28.6139, longitude: 77.209 };
  const mumbai = { latitude: 19.076, longitude: 72.8777 };
  const km = haversineKm(delhi, mumbai);
  assert.ok(km > 1100 && km < 1200, `expected ~1150 km, got ${km}`);
});

test("formatDistance switches between metres and kilometres", () => {
  assert.equal(formatDistance(0.42), "420 m");
  assert.equal(formatDistance(2.34), "2.3 km");
  assert.equal(formatDistance(-1), "");
});

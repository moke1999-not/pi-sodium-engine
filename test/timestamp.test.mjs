import assert from "node:assert/strict";
import { test } from "node:test";
import { installTimestampCache } from "../renderer/timestamp.mjs";

const TIME = { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };
const DATE_TIME = { year: "numeric", month: "2-digit", day: "2-digit", ...TIME };

test("timestamp cache matches native output across runtime TZ changes and DST", () => {
  const previousTZ = process.env.TZ;
  const nativeString = Date.prototype.toLocaleString;
  const nativeTime = Date.prototype.toLocaleTimeString;
  const cache = installTimestampCache(globalThis);
  const zones = [
    { name: "UTC", instants: [["2024-01-01T00:30:00Z", 0]] },
    { name: "Asia/Kathmandu", instants: [["2024-01-01T00:30:00Z", -345, [2024, 0, 1]]] },
    { name: "America/New_York", instants: [
      ["2024-01-01T00:30:00Z", 300, [2023, 11, 31]],
      ["2024-03-10T06:59:59Z", 300], ["2024-03-10T07:00:00Z", 240],
      ["2024-11-03T05:30:00Z", 240], ["2024-11-03T06:30:00Z", 300],
    ] },
    { name: "Australia/Lord_Howe", instants: [
      ["2024-10-05T15:29:59Z", -630], ["2024-10-05T15:30:00Z", -660],
    ] },
  ];

  try {
    for (const { name, instants } of zones) {
      process.env.TZ = name;
      for (const [iso, expectedOffset, expectedDate] of instants) {
        const date = new Date(iso);
        assert.equal(date.getTimezoneOffset(), expectedOffset, `${name} offset at ${iso}`);
        if (expectedDate) assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate()], expectedDate);
        const expected = [nativeTime.call(date, "en-US", TIME), nativeString.call(date, "en-US", DATE_TIME)];
        assert.deepEqual([date.toLocaleTimeString("en-US", TIME), date.toLocaleString("en-US", DATE_TIME)], expected, `${name} at ${iso}`);
        assert.equal(cache.stats().misses, 2, "timezone changes reuse the same two formatters");
      }
    }
  } finally {
    cache.dispose();
    if (previousTZ === undefined) delete process.env.TZ; else process.env.TZ = previousTZ;
  }
  assert.equal(Date.prototype.toLocaleString, nativeString);
  assert.equal(Date.prototype.toLocaleTimeString, nativeTime);
});

test("timestamp cache falls back for historical second offsets and ignores Date method overrides", () => {
  const previousTZ = process.env.TZ;
  const nativeString = Date.prototype.toLocaleString;
  const nativeTime = Date.prototype.toLocaleTimeString;
  const cache = installTimestampCache(globalThis);

  try {
    process.env.TZ = "Africa/Monrovia";
    for (const iso of ["1969-12-31T23:59:59Z", "1970-01-01T00:00:00Z", "1971-06-01T12:00:00Z"]) {
      const date = new Date(iso);
      assert.equal(date.toLocaleTimeString("en-US", TIME), nativeTime.call(date, "en-US", TIME), iso);
      assert.equal(date.toLocaleString("en-US", DATE_TIME), nativeString.call(date, "en-US", DATE_TIME), iso);
    }
    assert.equal(cache.stats().misses, 0, "Monrovia second-offset dates stay native");

    process.env.TZ = "America/New_York";
    const date = new Date("2024-01-01T00:30:00Z");
    date.getTimezoneOffset = () => 0;
    assert.equal(date.toLocaleTimeString("en-US", TIME), nativeTime.call(date, "en-US", TIME));
    assert.equal(date.toLocaleString("en-US", DATE_TIME), nativeString.call(date, "en-US", DATE_TIME));
  } finally {
    cache.dispose();
    if (previousTZ === undefined) delete process.env.TZ; else process.env.TZ = previousTZ;
  }
});

// Run: node lib/site-lock.test.mjs
// Pins dailyPassword() so the Next side and the WordPress mailer (nadlanistim-site-lock-mail.php) can't drift apart:
// the PHP function must give the same value for the same input.
import assert from "node:assert/strict";
import { dailyPassword, israelDate, lockKey } from "./site-lock.ts";

assert.equal(await dailyPassword("test-secret", "2026-12-19"), "7ste-r28m");
assert.notEqual(await dailyPassword("test-secret", "2026-12-20"), await dailyPassword("test-secret", "2026-12-19"));
assert.equal(israelDate(new Date("2026-12-18T21:59:00Z")), "2026-12-18"); // 23:59 in Israel (winter, UTC+2)
assert.equal(israelDate(new Date("2026-12-18T22:00:00Z")), "2026-12-19"); // midnight
assert.equal(israelDate(new Date("2026-07-01T21:00:00Z")), "2026-07-02"); // summer, UTC+3
assert.equal(await lockKey(" K7M2 x9pq"), await lockKey("k7m2-x9pq"));
console.log("site-lock ok");

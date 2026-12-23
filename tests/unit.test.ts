import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, dateIn, inr, longestStreak, rank, toPaise, weekEnd, weekStartFor, flagsFor } from "../src/lib/logic";

test("week runs Monday to Sunday", () => {
  assert.equal(weekStartFor("2026-12-23", 1), "2026-12-21");
  assert.equal(weekStartFor("2026-12-27", 1), "2026-12-21");
  assert.equal(weekStartFor("2026-12-28", 1), "2026-12-28");
  assert.equal(weekEnd("2026-12-28", 1), "2027-01-03");
});
test("IST midnight is the boundary", () => {
  assert.equal(dateIn("Asia/Kolkata", new Date("2026-12-27T18:29:59Z")), "2026-12-27");
  assert.equal(dateIn("Asia/Kolkata", new Date("2026-12-27T18:30:00Z")), "2026-12-28");
});
test("changing the start day gives a short transition week", () => assert.equal(weekEnd("2026-12-28", 5), "2026-12-31"));
test("money, ties, streaks", () => {
  assert.equal(toPaise("0.1") + toPaise("0.2"), 30);
  assert.equal(inr(450000), "₹4,50,000");
  assert.equal(inr(3933.5), "₹3,933.50");
  assert.deepEqual(rank([{ net: 5 }, { net: 9 }, { net: 9 }]).map((r) => r.rank), [1, 1, 3]);
  assert.deepEqual(longestStreak([true, true, false, true]), { best: 2, current: 1 });
});
test("flags and CSV safety", () => {
  assert.deepEqual(flagsFor({ net: 100 }, { net: 9000, date: "2026-12-23" }, "2026-12-23"), ["profit increased"]);
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell(-500), "-500");
});

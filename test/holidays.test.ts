import test from "node:test";
import assert from "node:assert/strict";
import { koreanHolidays } from "../src/holidays";

test("Korean solar and lunar dates in 2026, including new holidays and the election", () => {
  const dates = koreanHolidays(2026);
  const ko = (day: string) => dates.get("2026-" + day)?.name[0];
  assert.equal(ko("02-16"), "설날 연휴");
  assert.equal(ko("02-17"), "설날");
  assert.equal(ko("02-18"), "설날 연휴");
  assert.equal(ko("05-01"), "노동절");
  assert.equal(ko("05-24"), "부처님오신날");
  assert.equal(ko("06-03"), "전국동시지방선거일");
  assert.equal(ko("07-17"), "제헌절");
  for (const d of ["03-02", "05-25", "08-17", "10-05"])
    assert.match(ko(d) ?? "", /^대체공휴일/);
  for (const d of ["09-24", "09-25", "09-26"])
    assert.match(ko(d) ?? "", /^추석/);
  assert.equal(ko("09-28"), undefined);
});

test("2027 substitutes depend on the actual holiday, not just weekends", () => {
  const dates = koreanHolidays(2027);
  for (const d of [
    "02-06",
    "02-07",
    "02-08",
    "05-13",
    "09-14",
    "09-15",
    "09-16",
  ])
    assert.ok(dates.has("2027-" + d), d);
  for (const d of ["02-09", "05-03", "07-19", "12-27"])
    assert.match(
      dates.get("2027-" + d)?.name[1] ?? "",
      /^Substitute holiday/,
      d,
    );
  assert.equal(dates.get("2027-06-06")?.name[0], "현충일");
  assert.equal(dates.has("2027-06-07"), false);
  assert.equal(dates.has("2027-01-04"), false);
});

test("coinciding holidays share one substitute after the full block", () => {
  const a = koreanHolidays(2025);
  assert.match(a.get("2025-05-05")!.name[0], /어린이날.*부처님오신날/);
  assert.ok(a.has("2025-05-06"));
  assert.equal(a.has("2025-05-07"), false);
  const b = koreanHolidays(2028);
  assert.match(b.get("2028-10-03")!.name[0], /개천절.*추석/);
  assert.equal(b.get("2028-10-04")?.name[0], "추석 연휴");
  assert.ok(b.has("2028-10-05"));
  assert.equal(b.has("2028-10-06"), false);
});

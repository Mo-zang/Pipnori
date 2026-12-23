// Republic of Korea: 관공서의 공휴일에 관한 규정, articles 2 and 3.
// https://www.law.go.kr/법령/관공서의공휴일에관한규정
// Annual cross-check: https://astro.kasi.re.kr/kor/life/post/calendarData
type Name = [ko: string, en: string];
type Rule = "none" | "weekend" | "sunday";
type Holiday = { name: Name; short: Name; rule: Rule };

const election: Name = ["국회의원 선거일", "National Assembly election"];
const presidential: Name = ["대통령 선거일", "Presidential election"];
const local: Name = ["전국동시지방선거일", "Local elections"];
const special: Name = ["임시공휴일", "Special public holiday"];
// One-off days must be confirmed separately, not guessed from a recurrence.
const extra: Record<string, Name> = {
  "2014-06-04": local,
  "2015-08-14": special,
  "2016-04-13": election,
  "2016-05-06": special,
  "2017-05-09": presidential,
  "2017-10-02": special,
  "2018-06-13": local,
  "2020-04-15": election,
  "2020-08-17": special,
  "2022-03-09": presidential,
  "2022-06-01": local,
  "2023-10-02": special,
  "2024-04-10": election,
  "2024-10-01": special,
  "2025-01-27": special,
  "2025-06-03": presidential,
  "2026-06-03": local,
  "2028-04-12": election,
};

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const shift = (date: string, days: number) =>
  iso(Date.parse(date) + days * 86400000);
const weekday = (date: string) => new Date(date).getUTCDay();

export function koreanHolidays(year: number) {
  const days = new Map<string, Holiday>();
  const overlaps = new Set<string>();
  if (!Number.isInteger(year) || year < 2014 || year > 9999) return days;
  const prefix = year + "-";
  const lunar = new Intl.DateTimeFormat("en-US-u-ca-dangi", {
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Seoul",
  });

  // Dangi names leap months differently (e.g. 4bis). Match only regular months.
  function lunarDate(start: string, month: string, day: string) {
    const first = Date.parse(prefix + start);
    for (let i = 0; i < 45; i++) {
      const ms = first + i * 86400000;
      const parts = lunar.formatToParts(ms);
      if (
        parts.some((p) => p.type === "month" && p.value === month) &&
        parts.some((p) => p.type === "day" && p.value === day)
      )
        return iso(ms);
    }
  }

  function add(date: string, name: Name, short: Name, rule: Rule = "none") {
    const old = days.get(date);
    if (old) {
      overlaps.add(date);
      days.set(date, {
        name: [old.name[0] + " · " + name[0], old.name[1] + " / " + name[1]],
        short: ["공휴일", "Holiday"],
        rule: old.rule !== "none" ? old.rule : rule,
      });
    } else days.set(date, { name, short, rule });
  }
  const national = year >= 2021 ? "weekend" : "none";
  const religious = year >= 2023 ? "weekend" : "none";
  add(prefix + "01-01", ["신정", "New Year's Day"], ["신정", "NYD"]);
  add(
    prefix + "03-01",
    ["삼일절", "Independence Movement Day"],
    ["삼일절", "Mar 1"],
    year >= 2022 ? "weekend" : "none",
  );
  if (year >= 2026) {
    add(
      prefix + "05-01",
      ["노동절", "Labor Day"],
      ["노동절", "Labor"],
      "weekend",
    );
    add(
      prefix + "07-17",
      ["제헌절", "Constitution Day"],
      ["제헌절", "Const."],
      "weekend",
    );
  }
  add(
    prefix + "05-05",
    ["어린이날", "Children's Day"],
    ["어린이날", "Kids"],
    "weekend",
  );
  add(prefix + "06-06", ["현충일", "Memorial Day"], ["현충일", "Mem."]);
  add(
    prefix + "08-15",
    ["광복절", "Liberation Day"],
    ["광복절", "Liber."],
    national,
  );
  add(
    prefix + "10-03",
    ["개천절", "National Foundation Day"],
    ["개천절", "Found."],
    national,
  );
  add(
    prefix + "10-09",
    ["한글날", "Hangeul Day"],
    ["한글날", "Hangul"],
    national,
  );
  add(
    prefix + "12-25",
    ["성탄절", "Christmas Day"],
    ["성탄절", "Xmas"],
    religious,
  );
  function festival(center: string | undefined, name: Name, short: Name) {
    if (!center) return;
    const adjacent: Name = [name[0] + " 연휴", name[1] + " holiday"];
    add(shift(center, -1), adjacent, short, "sunday");
    add(center, name, short, "sunday");
    add(shift(center, 1), adjacent, short, "sunday");
  }
  festival(
    lunarDate("01-15", "1", "1"),
    ["설날", "Seollal"],
    ["설날", "Seollal"],
  );
  festival(
    lunarDate("09-01", "8", "15"),
    ["추석", "Chuseok"],
    ["추석", "Chus."],
  );
  const buddha = lunarDate("04-20", "4", "8");
  if (buddha)
    add(
      buddha,
      ["부처님오신날", "Buddha's Birthday"],
      ["부처님", "Buddha"],
      religious,
    );
  for (const [date, name] of Object.entries(extra)) {
    if (date.startsWith(prefix))
      add(
        date,
        name,
        name === special ? ["임시휴일", "Special"] : ["선거일", "Vote"],
      );
  }

  // One substitute per qualifying date, after the whole holiday block.
  for (const date of [...days.keys()].sort()) {
    const { rule, name } = days.get(date)!;
    const dow = weekday(date);
    const qualifies =
      dow === 0 || (dow === 6 ? rule === "weekend" : overlaps.has(date));
    if (rule === "none" || !qualifies) continue;
    let next = shift(date, 1);
    while (days.has(next) || weekday(next) === 0 || weekday(next) === 6)
      next = shift(next, 1);
    add(
      next,
      ["대체공휴일 (" + name[0] + ")", "Substitute holiday: " + name[1]],
      ["대체휴일", "Subst."],
    );
  }
  return days;
}

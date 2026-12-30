import { _electron as electron } from "playwright-core";
import assert from "node:assert/strict";
import { verifyFormats } from "./verify-formats.mjs";
import { mkdtempSync, copyFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  profile = mkdtempSync(join(tmpdir(), "pip-check-"));
const personal = process.argv.includes("--personal");
if (personal)
  copyFileSync(
    join(homedir(), "Library/Application Support/Pipnori/first.pip"),
    join(profile, "first.pip"),
  );
const out = personal
  ? ".private"
  : process.argv.includes("--screens")
    ? "site/public"
    : join(profile, "screens");
mkdirSync(out, { recursive: true });
if (!process.env.CI) console.log("Screenshots:", out);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// A hosted Mac's first Chromium frame can take much longer than a local launch.
const readyTimeout = process.env.CI ? 60000 : 18000;
let app;
async function launch() {
  app = await electron.launch({
    executablePath: require("electron"),
    args: ["."],
    env: { ...process.env, PIP_TEST: profile },
    timeout: readyTimeout,
  });
  app.on("window", (p) =>
    p.on("pageerror", (e) =>
      console.log("renderer error", e.message.slice(0, 120)),
    ),
  );
  return find("home", "main");
}
async function find(k, selector) {
  const match = (p) => new URL(p.url()).searchParams.get("key")?.startsWith(k);
  const deadline = Date.now() + readyTimeout;
  while (Date.now() < deadline) {
    const p = app.windows().find(match);
    if (p) {
      await p.waitForSelector(selector, { timeout: readyTimeout });
      p.setDefaultTimeout(readyTimeout);
      console.log("Visible window:", k);
      return p;
    }
    await wait(80);
  }
  throw Error("Window not found: " + k);
}
async function stats() {
  await app.evaluate(({ app }) => app.getAppMetrics().length);
  await wait(2200);
  const r = await app.evaluate(({ app }) =>
    app
      .getAppMetrics()
      .map((x) => [x.cpu.percentCPUUsage, x.memory.workingSetSize]),
  );
  console.log(
    "processes, CPU % sum, working set MiB sum",
    r.length,
    +r.reduce((n, x) => n + x[0], 0).toFixed(2),
    Math.round(r.reduce((n, x) => n + x[1], 0) / 1024),
  );
}
async function test() {
  let home = await launch();
  const buddy = await find("pet_", "canvas");
  await buddy.waitForFunction(
    () =>
      document
        .querySelector("canvas")
        ?.getContext("2d")
        .getImageData(0, 0, 540, 540)
        .data.some((v, i) => i % 4 === 3 && v),
    null,
    { timeout: readyTimeout },
  );
  const a = await buddy.locator("canvas").screenshot({
    omitBackground: true,
    ...(personal ? { path: out + "/buddy.png" } : {}),
  });
  const deadline = Date.now() + readyTimeout;
  let b;
  do {
    await wait(720);
    b = await buddy.locator("canvas").screenshot({ omitBackground: true });
  } while (a.equals(b) && Date.now() < deadline);
  assert(!a.equals(b), "frames did not change");
  assert.equal(
    await buddy.evaluate(
      () =>
        document
          .querySelector("canvas")
          .getContext("2d")
          .getImageData(0, 0, 1, 1).data[3],
    ),
    0,
  );
  if (process.argv.includes("--formats")) {
    await verifyFormats(home, buddy);
    return;
  }
  await home.evaluate(() => window.pip.call("prefs", { pause: true }));
  const add = home.getByRole("button", { name: "할 일 추가" });
  for (const text of [
    "물 한 잔 마시기",
    "오전 회의 자료 정리",
    "친구에게 생일 카드 쓰기",
    "저녁 산책 30분",
  ]) {
    await add.click();
    await home.getByLabel("할 일 내용").fill(text);
    await home.getByRole("button", { name: "저장", exact: true }).click();
  }
  await home.getByRole("checkbox").first().click();
  const note =
    "오늘의 작은 약속\\n\\n오후 2시 팀 미팅\\n산책길에 꽃집 들르기 ♡".replaceAll(
      "\\n",
      "\n",
    );
  await home.locator("textarea").fill(note);
  await home.locator("textarea").blur();
  await home.mouse.move(2, 3);
  await wait(450);
  await home.getByText("다꾸펫", { exact: true }).waitFor();
  await home.screenshot({ path: out + "/screen.png", omitBackground: true });
  await home.evaluate(() => window.pip.call("prefs", { pause: false }));
  await stats();
  await buddy.mouse.click(61, 62);
  const tasks = await find("tasks", ".tasks");
  assert.equal(await tasks.locator(".todo").count(), 4);
  await tasks.locator(".traffic button").first().click();
  await buddy.mouse.move(64, 60);
  await buddy.mouse.down();
  await buddy.mouse.move(86, 75, { steps: 5 });
  await buddy.mouse.up();
  await wait(360);
  assert(!app.windows().some((p) => p.url().endsWith("key=tasks")));
  await home.getByTitle("캐릭터 관리").click();
  const studio = await find("studio", ".studio");
  await wait(470);
  await studio.screenshot({ path: out + "/studio.png", omitBackground: true });
  if (process.argv.includes("--url")) {
    await studio.getByTitle("이미지 URL").click();
    const modal = studio.getByRole("dialog");
    await modal
      .getByLabel("HTTPS URL")
      .fill(
        "https://raw.githubusercontent.com/Mo-zang/Pipnori/main/site/public/motion.gif",
      );
    await modal.getByRole("button", { name: "가져오기" }).click();
    await modal.locator("canvas").waitFor({ timeout: 15000 });
    await modal.getByRole("button", { name: "새 친구 추가" }).click();
    await studio.waitForFunction(
      () => document.querySelector("select")?.options.length === 2,
    );
    const { state } = await studio.evaluate(() => window.pip.call("read"));
    assert(state.pets[1].clips.idle.file.endsWith(".gif"));
    assert(!JSON.stringify(state).includes("raw.githubusercontent.com"));
    console.log("HTTPS GIF preview and local-only import passed");
    await studio.evaluate(async () => {
      const { state } = await window.pip.call("read");
      await window.pip.call("pets", state.pets.slice(0, 1));
    });
    await wait(500);
  }
  await studio.getByTitle("복제").click();
  await studio.waitForFunction(
    () => document.querySelector("select")?.options.length === 2,
  );
  await studio.getByTitle("복제").click();
  await studio.waitForFunction(
    () => document.querySelector("select")?.options.length === 3,
  );
  const petsReady = Date.now() + readyTimeout;
  while (app.windows().filter((p) => p.url().includes("key=pet_")).length < 3 &&
    Date.now() < petsReady) await wait(100);
  assert.equal(
    app.windows().filter((p) => p.url().includes("key=pet_")).length,
    3,
  );
  await studio.locator(".traffic button").first().click();
  await stats();
  for (const [k, selector] of Object.entries({
    notes: ".notes",
    timer: ".timer",
    calendar: ".month",
    clock: ".clock",
    calc: ".calc",
    watch: ".clock",
    day: "input[type=date]",
    settings: ".preferences",
  })) {
    await home.evaluate((k) => window.pip.call("open", k), k);
    const w = await find(k, selector);
    if (k === "calendar") {
      await w.locator("input[type=date]").fill("2027-02-01");
      await w.locator('.month button[aria-label^="2027-02-09"]').click();
      const holiday = w.getByRole("status").filter({ hasText: "대체공휴일" });
      await holiday.waitFor();
      assert.match(await holiday.innerText(), /설날/);
      assert.ok(await w.locator(".month").evaluate((grid) =>
        grid.parentElement.scrollHeight <= grid.parentElement.clientHeight + 1
      ), "Calendar controls should fit before adding events");
      await w.mouse.move(2, 3);
      await w.screenshot({ path: join(profile, "calendar.png"), omitBackground: true });
      await w.getByTitle("다음 달").click();
      await w.locator('.month button[aria-label="2027-03-01 삼일절"]').waitFor();
      await w.getByTitle("이전 달").click();
      await w.locator('.month button[aria-label="2027-02-07 설날"]').click();
      await w.getByPlaceholder("일정").fill("가족 식사");
      await w.getByPlaceholder("일정").press("Enter");
      await w.getByText("가족 식사", { exact: true }).waitFor();
      await w.evaluate(() => window.pip.call("prefs", { dark: true, lang: "en" }));
      await w.locator('main[data-theme="dark"] .month button[title="Seollal"]').waitFor();
      await home.getByText("DakkuPet", { exact: true }).waitFor();
      await w.screenshot({ path: join(profile, "calendar-dark.png"), omitBackground: true });
      await w.evaluate(() => window.pip.call("prefs", { dark: false, lang: "ko" }));
      await w.getByTitle("이전 달").waitFor();
      console.log("Calendar: holiday, event, navigation and English dark theme passed");
    }
    if (k === "calc") {
      for (const n of ["000", "5", "000", "+", "1", ".", "000", "="])
        await w.getByRole("button", { name: n, exact: true }).click();
      assert.equal(
        (await w.locator(".calc output").innerText()).trim(),
        "5001",
      );
      await w.screenshot({ path: out + "/calc.png", omitBackground: true });
      const keys = async (list, expected) => {
        for (const key of list) await w.keyboard.press(key);
        assert.equal((await w.locator(".calc output").innerText()).trim(), expected, list.join(" "));
      };
      await keys(["Escape", "1", "2", "9", "Backspace", "+", "3", "Enter"], "15");
      await keys(["*", "2", "=", "/", "4", "Enter"], "7.5");
      await keys(["-", "0", ",", "5", "Enter"], "7");
      await keys(["Delete", "8", "0", "%", "Control+c"], "0.8");
      await keys(["c", "3", "x", "3", "Enter"], "9");
      // Playwright's US layout sends End for Numpad1 and 1 for Shift+Numpad1.
      await keys(["Numpad1"], "9");
      await keys(["NumpadAdd", "Shift+Numpad1", "NumpadEnter"], "10");
      await w.keyboard.press("+");
      await w.getByRole("button", { name: "5", exact: true }).click();
      await keys(["Enter"], "15");
      console.log("Calculator: keyboard, number pad and mixed clicks passed");
    }
    if (k === "timer") {
      await w.locator(".start").click();
      await wait(1100);
      await w.locator(".start").click();
      assert(!(await w.locator("strong").last().innerText()).includes("25:00"));
    }
    await w.locator(".traffic button").first().click();
  }
  await home.evaluate(() => window.pip.call("open", "help"));
  const help = await find("help", "iframe");
  await help
    .frameLocator("iframe")
    .getByText("1. 처음 실행하기")
    .waitFor({ timeout: readyTimeout });
  await help.locator(".traffic button").first().click();
  if (!personal) await verifyFormats(home, buddy);
  await wait(450);
  await app.close();
  home = await launch();
  assert.equal(await home.locator("textarea").inputValue(), note);
  assert.equal(await home.locator(".todo.done").count(), 1);
  assert(existsSync(join(profile, "desk.json")));
  console.log(
    "UI smoke passed: animated alpha, click, drag, widgets, timer, 3 friends, persistence",
  );
}
try {
  await test();
} finally {
  if (app) await app.close().catch(() => {});
}

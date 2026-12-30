import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  Tray,
  Notification,
  globalShortcut,
  screen,
  dialog,
  shell,
  clipboard,
  powerMonitor,
  session,
} from "electron";
import type { MenuItemConstructorOptions, Rectangle } from "electron";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  actions,
  eligible,
  day,
  Motion,
  motions,
  State,
  pet,
  Pet,
  schema,
  panels,
  Panel,
  fit,
  files,
  settings,
} from "./model";
import { Storage, bounded } from "./storage";
import { downloadImage } from "./download";
import { MB, MAX, unpack } from "./pack";
import { onMac, startup, primaryArea, platform } from "./platform";
import { z } from "zod";
import { label } from "./words";
app.setName("DakkuPet");
const test = !app.isPackaged && process.env.PIP_TEST;
// The old folder is also the single-instance lock and Windows consent location.
const profile = test || path.join(app.getPath("appData"), "Pipnori");
fs.mkdirSync(profile, { recursive: true, mode: 0o700 });
app.setPath("userData", profile);
if (!app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(boot)
    .catch(() => {
      dialog.showErrorBox(
        "DakkuPet",
        "데이터를 열지 못했어요. 기존 데이터를 보존하고 종료합니다. / Could not open local data.",
      );
      app.quit();
    });
const page = path.join(__dirname, "index.html"),
  store = new Storage(app.getPath("userData"));
const wins = new Map<string, BrowserWindow>();
const actors = new Map<
  string,
  {
    name: Motion;
    until: number;
    next: number;
    goal?: { x: number; y: number };
    drag?: { x: number; y: number };
  }
>();
let state: State,
  tray: Tray,
  quitting = false,
  full = false,
  saveJob: NodeJS.Timeout | undefined;
let pending: Awaited<ReturnType<typeof unpack>> | undefined;
const petKey = (id: string) => "pet_" + id;
const send = (w: BrowserWindow | undefined, key: string, value?: unknown) => {
  if (w && !w.isDestroyed()) w.webContents.send("notice", key, value);
};
const msg = (a: string, b: string) => (state.prefs.lang === "ko" ? a : b);
function log(e: unknown) {
  try {
    fs.appendFileSync(
      path.join(store.root, "errors.log"),
      new Date().toISOString() +
        " " +
        (e instanceof Error ? e.name : "Failure") +
        "\n",
    );
  } catch {}
}
function flush() {
  clearTimeout(saveJob);
  try {
    store.save(state);
  } catch (e) {
    log(e);
    for (const w of wins.values()) send(w, "error");
  }
}
function persist() {
  clearTimeout(saveJob);
  saveJob = setTimeout(flush, 290);
}
function changed(except?: BrowserWindow) {
  persist();
  for (const [key, w] of wins)
    if (!key.startsWith("pet_") && w !== except) send(w, "state", state);
}
function findPet(id: string) {
  const p = state.pets.find((v) => v.id === id);
  if (!p) throw Error("no pet");
  return p;
}
function area(r: Rectangle) {
  return screen.getDisplayMatching(r).workArea;
}
function pinned(key: string, w: BrowserWindow) {
  const isPet = key.startsWith("pet_"),
    s = state.prefs;
  w.setAlwaysOnTop(s.top, isPet ? "floating" : "normal");
  if (!onMac && !isPet) w.setOpacity(s.opacity / 100);
  w.setIgnoreMouseEvents(isPet && s.pass);
  if (isPet) send(w, "pet", { pet: findPet(key.slice(4)), prefs: s });
}
function position(key: string, w: BrowserWindow) {
  const rect = w.getBounds();
  state.bounds[key] = rect;
  persist();
}
function create(key: string, rect: Rectangle, petWin = false) {
  const w = new BrowserWindow({
    ...fit(rect, area(rect)),
    minWidth: petWin ? 56 : 360,
    minHeight: petWin ? 56 : 280,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: !petWin,
    resizable: !petWin,
    skipTaskbar: petWin,
    focusable: !petWin,
    backgroundColor: "#00000000",
    maximizable: !petWin,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      webviewTag: false,
      backgroundThrottling: true,
    },
  });
  wins.set(key, w);
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.webContents.on("will-attach-webview", (e) => e.preventDefault());
  w.on("closed", () => {
    wins.delete(key);
    actors.delete(key);
  });
  if (!petWin) {
    w.on("moved", () => position(key, w));
    w.on("resized", () => position(key, w));
    w.on("close", () => {
      if (!quitting) {
        position(key, w);
        state.open = state.open.filter((k) => k !== key);
        changed();
      }
    });
  }
  w.once("ready-to-show", () => {
    if (w.isDestroyed()) return;
    pinned(key, w);
    if (petWin) w.showInactive();
    else w.show();
  });
  w.loadFile(page, { query: { key } });
  return w;
}
function open(key: Panel = "home") {
  const existing = wins.get(key);
  if (existing) {
    existing.restore();
    existing.show();
    existing.focus();
    return existing;
  }
  const a = primaryArea(),
    big = ["studio", "help", "settings"].includes(key);
  const width = big ? 760 : key === "home" ? 620 : 430,
    height = big ? 680 : key === "home" ? 455 : 425;
  const n = state.open.length * 12;
  const w = create(
    key,
    state.bounds[key] || {
      x: Math.round(a.x + (a.width - width) / 2) + n,
      y: Math.round(a.y + (a.height - height) / 2) + n,
      width,
      height,
    },
  );
  if (!state.open.includes(key)) {
    state.open.push(key);
    persist();
  }
  return w;
}
function sync() {
  const s = state.prefs;
  for (const [key, w] of wins) {
    if (
      key.startsWith("pet_") &&
      !state.pets.some((p) => petKey(p.id) === key)
    ) {
      w.destroy();
      delete state.bounds[key];
      continue;
    }
    pinned(key, w);
  }
  state.pets.forEach((p, i) => {
    const k = petKey(p.id),
      old = wins.get(k);
    if (
      s.mode === "widgets" ||
      !p.visible ||
      full ||
      (s.focusMode && !state.timer.rest && !!state.timer.end)
    ) {
      if (old) old.destroy();
      return;
    }
    const a = primaryArea(),
      home = wins.get("home")?.getBounds();
    const init = state.bounds[k] || {
      x: home
        ? home.x + home.width - (i + 1) * (p.size + 8) - 8
        : a.x + a.width - p.size - 30 - i * p.size,
      y: home ? home.y - p.size + 16 : a.y + a.height - p.size,
      width: p.size,
      height: p.size,
    };
    const r = fit({ ...init, width: p.size, height: p.size }, area(init));
    if (!old) {
      actors.set(k, { name: "idle", until: 0, next: Date.now() + 5500 });
      create(k, r, true);
    } else if (old.getSize()[0] !== p.size) old.setBounds(r);
  });
  trayMenu();
}
function idle(k: string) {
  const a = actors.get(k);
  if (!a) return;
  a.name = "idle";
  a.goal = undefined;
  a.next = Date.now() + 2200 + Math.random() * 6400;
  send(wins.get(k), "motion", "idle");
}
function pose(p: Pet, name: Motion) {
  const k = petKey(p.id),
    a = actors.get(k),
    w = wins.get(k);
  if (!a || !w || a.drag || state.prefs.pause) return;
  const r = w.getBounds(),
    ar = area(r),
    others = [...wins].filter(
      ([id, o]) => id !== k && o.isVisible() && !o.isMinimized(),
    );
  const peers = others.filter(([id]) => id.startsWith("pet_")),
    widgets = others.filter(([id]) => !id.startsWith("pet_"));
  const m = p.clips[name] ? name : "idle";
  if (m === "idle") {
    idle(k);
    return;
  }
  let goal;
  const other = peers[0]?.[1].getBounds(),
    panel = widgets[0]?.[1].getBounds();
  if (m === "chase" && other)
    goal = { x: other.x - r.width * 0.66, y: other.y };
  if (["walk", "run"].includes(m))
    goal = {
      x: r.x + (Math.random() > 0.5 ? 1 : -1) * (100 + Math.random() * 200),
      y: r.y,
    };
  if (panel && ["sit", "peek", "hang", "climb"].includes(m)) {
    goal = {
      x:
        panel.x +
        (m === "peek" ? panel.width - 10 : panel.width / 2 - r.width / 2),
      y:
        panel.y -
        r.height * (m === "hang" ? 0.26 : m === "peek" ? -0.05 : 0.83),
    };
  }
  if (m === "greet" && other) {
    const [id, win] = peers[0],
      peer = actors.get(id);
    if (peer && !peer.drag && findPet(id.slice(4)).clips.greet) {
      peer.name = "greet";
      peer.until = Date.now() + 3000;
      peer.goal = undefined;
      send(win, "motion", "greet");
    }
  }
  const c = p.clips[m]!;
  a.name = m;
  a.until =
    Date.now() +
    Math.max(
      m === "sleep" ? 7800 : 3000,
      (c.ms * c.cols * c.rows * Math.max(c.repeat, 1)) / c.rate,
    );
  a.goal = goal
    ? fit(
        { ...r, ...goal },
        panel && ["sit", "peek", "hang", "climb"].includes(m)
          ? area(panel)
          : ar,
      )
    : undefined;
  send(w, "motion", m);
}
function choose(p: Pet) {
  const list = eligible(
    p,
    actors.size > 1,
    wins.size > actors.size,
    !state.timer.rest && !!state.timer.end,
  );
  let n = Math.random() * list.reduce((sum, m) => sum + p.clips[m]!.weight, 0);
  pose(p, list.find((m) => (n -= p.clips[m]!.weight) < 0) || "idle");
}
function tick() {
  const t = Date.now(),
    save = state.prefs.savePower || powerMonitor.isOnBatteryPower();
  let moving = false;
  for (const [key, a] of actors) {
    const w = wins.get(key);
    if (!w || !w.isVisible() || a.drag || state.prefs.pause) continue;
    const p = findPet(key.slice(4));
    if (a.name !== "idle" && t >= a.until) {
      position(key, w);
      idle(key);
      continue;
    }
    if (a.name === "idle" && t > a.next) {
      a.next = t + 5000;
      if (Math.random() * 100 < p.frequency * (save ? 0.45 : 1)) choose(p);
    }
    if (!a.goal) continue;
    moving = true;
    const r = w.getBounds(),
      dx = a.goal.x - r.x,
      dy = a.goal.y - r.y,
      d = Math.hypot(dx, dy);
    if (d < 2) {
      position(key, w);
      a.goal = undefined;
      continue;
    }
    const speed =
      p.speed *
      (["run", "chase"].includes(a.name) ? 2 : 1) *
      (save ? 0.1 : 0.033);
    const f = Math.min(1, Math.max(speed, 1) / d);
    w.setPosition(Math.round(r.x + dx * f), Math.round(r.y + dy * f), false);
  }
  setTimeout(tick, moving ? (save ? 100 : 33) : 500);
}
function celebrate(m: Motion) {
  for (const p of state.pets) if (p.clips[m]) pose(p, m);
}
function timer() {
  const t = state.timer;
  if (!t.end || t.end > Date.now()) return;
  if (!t.rest)
    state.worklog = state.worklog.slice(-19999).concat({
      date: day(new Date(t.end)),
      minutes: Math.max(1, Math.round(t.duration / 60)),
    });
  const secs = 60 * (t.rest ? state.prefs.work : state.prefs.rest);
  state.timer = { rest: !t.rest, end: 0, left: secs, duration: secs };
  sync();
  changed();
  celebrate("celebrate");
  if (Notification.isSupported())
    new Notification({
      title: "DakkuPet",
      body: t.rest
        ? msg("휴식 끝!", "Break over!")
        : msg("집중 완료! 잠시 쉬어요.", "Great work! Time for a break."),
    }).show();
}
function setPrefs(value: unknown) {
  const next = settings.parse({
    ...state.prefs,
    ...z.record(z.string(), z.unknown()).parse(value),
  });
  if (next.autoStart !== state.prefs.autoStart) startup(next.autoStart);
  if (!state.timer.end && state.timer.left === state.timer.duration) {
    const secs = 60 * (state.timer.rest ? next.rest : next.work);
    state.timer.left = state.timer.duration = secs;
  }
  const old = state.prefs.mode;
  state.prefs = next;
  if (old !== next.mode) {
    if (next.mode === "pets") {
      for (const [k, w] of wins)
        if (!k.startsWith("pet_") && k !== "settings") w.close();
    } else open();
  }
  sync();
  changed();
}
function rescue() {
  setPrefs({ pass: false, mode: "both", pause: false });
  const a = primaryArea();
  for (const [i, p] of state.pets.entries()) {
    p.visible = true;
    const r = fit(
      {
        x: a.x + Math.round(a.width / 2) + ((i % 4) - 2) * 145,
        y: a.y + a.height - p.size - 45 - Math.floor(i / 4) * 145,
        width: p.size,
        height: p.size,
      },
      a,
    );
    const k = petKey(p.id);
    state.bounds[k] = r;
    wins.get(k)?.setBounds(r);
    idle(k);
  }
  sync();
  open();
  changed();
}
function doAction(p: Pet, action: string) {
  const w = wins.get(petKey(p.id));
  if (!actions.includes(action as any)) return;
  if (action === "menu") {
    const items: MenuItemConstructorOptions[] = [
      "home",
      "notes",
      "tasks",
      "timer",
      "calendar",
      "studio",
      "settings",
    ].map((k) => ({
      label: label(k, state.prefs.lang),
      click: () => open(k as Panel),
    }));
    items.push(
      { type: "separator" },
      {
        label: msg("동작", "Motions"),
        submenu: Object.keys(p.clips).map((m) => ({
          label: label(m, state.prefs.lang),
          click: () => pose(p, m as Motion),
        })),
      },
      {
        label: msg("숨기기", "Hide"),
        click: () => {
          p.visible = false;
          sync();
          changed();
        },
      },
    );
    Menu.buildFromTemplate(items).popup();
    return;
  }
  if (action === "all") {
    for (const k of panels.slice(1, 9)) open(k);
    return;
  }
  if (action === "none") return;
  if (action === "speech")
    send(w, "speech", p.speech || msg("오늘도 파이팅!", "You got this!"));
  else if (action === "random") choose(p);
  else if (action === "quick") quick();
  else if (motions.includes(action as Motion)) pose(p, action as Motion);
  else if (panels.includes(action as Panel)) open(action as Panel);
}
function quick() {
  const w = open("notes");
  if (w.webContents.isLoading())
    w.webContents.once("did-finish-load", () =>
      setTimeout(() => send(w, "new"), 180),
    );
  else send(w, "new");
}
function trayMenu() {
  const s = state.prefs;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...panels.map((k) => ({ label: label(k, s.lang), click: () => open(k) })),
      { type: "separator" },
      {
        label: msg("캐릭터 숨기기", "Hide pets"),
        type: "checkbox",
        checked: s.mode === "widgets",
        click: () =>
          setPrefs({ mode: s.mode === "widgets" ? "both" : "widgets" }),
      },
      {
        label: msg("클릭 통과", "Click through"),
        type: "checkbox",
        checked: s.pass,
        click: () => setPrefs({ pass: !s.pass }),
      },
      {
        label: msg("일시 정지", "Pause"),
        type: "checkbox",
        checked: s.pause,
        click: () => setPrefs({ pause: !s.pause }),
      },
      { label: msg("모두 복구", "Recover all"), click: rescue },
      { label: msg("완전 종료", "Quit"), click: () => app.quit() },
    ]),
  );
}

let busy = false;
const project = "https://github.com/Mo-zang/Pipnori";
async function latest() {
  const result = await fetch(
    "https://api.github.com/repos/Mo-zang/Pipnori/releases/latest",
    { redirect: "error", signal: AbortSignal.timeout(8500) },
  );
  if (!result.ok) throw Error();
  const info = z
    .object({
      tag_name: z.string().regex(/^v\d+\.\d+\.\d+$/),
      body: z.string().max(60000).nullable(),
    })
    .parse(await result.json());
  return {
    version: info.tag_name.slice(1),
    notes: info.body?.slice(0, 4000) || "",
  };
}
async function request(w: BrowserWindow, key: string, op: string, v: any) {
  const p = key.startsWith("pet_") ? findPet(key.slice(4)) : null;
  if (op === "read")
    return {
      key,
      state: p ? undefined : state,
      pet: p,
      prefs: state.prefs,
      version: app.getVersion(),
      os: platform.label,
      prod: app.isPackaged,
    };
  if (op === "image") {
    if (typeof v !== "string") throw Error();
    if (files(p ? [p] : state.pets).has(v)) return store.image(v);
    if (!p && pending?.images.has(v)) return pending.images.get(v);
    if (!p && staged.has(v)) return staged.get(v);
    throw Error();
  }
  if (p) {
    const a = actors.get(key)!;
    if (op === "click") {
      if (["click", "double", "right"].includes(v))
        doAction(p, p[v as "click"]);
      return;
    }
    if (op === "grab") {
      const m = screen.getCursorScreenPoint(),
        [x, y] = w.getPosition();
      idle(key);
      a.drag = { x: m.x - x, y: m.y - y };
      return;
    }
    if (op === "move" && a.drag) {
      const m = screen.getCursorScreenPoint();
      w.setPosition(m.x - a.drag.x, m.y - a.drag.y, false);
      return;
    }
    if (op === "drop") {
      a.drag = undefined;
      w.setBounds(fit(w.getBounds(), area(w.getBounds())));
      position(key, w);
      return;
    }
    if (op === "ended") {
      idle(key);
      return;
    }
    if (op === "import") {
      open("studio");
      return;
    }
    return;
  }
  switch (op) {
    case "open":
      open(z.enum(panels).parse(v));
      break;
    case "min":
      w.minimize();
      break;
    case "max":
      if (w.isMaximized()) w.unmaximize();
      else w.maximize();
      break;
    case "close":
      w.close();
      break;
    case "quit":
      app.quit();
      break;
    case "copy":
      clipboard.writeText(z.string().max(30000).parse(v));
      break;
    case "prefs":
      setPrefs(v);
      break;
    case "rescue":
      rescue();
      break;
    case "set": {
      const data = z
        .object({
          notes: schema.shape.notes.optional(),
          tasks: schema.shape.tasks.optional(),
          events: schema.shape.events.optional(),
          watch: schema.shape.watch.optional(),
          timer: schema.shape.timer.optional(),
        })
        .strict()
        .parse(v);
      const finished = data.tasks?.some(
        (t) =>
          t.done.length >
          (state.tasks.find((x) => x.id === t.id)?.done.length ?? 0),
      );
      const next = schema.parse({ ...state, ...data });
      if (Buffer.byteLength(JSON.stringify(next)) > 4 * MB) throw Error();
      state = next;
      changed(w);
      if (data.timer) {
        sync();
        if (data.timer.end && !data.timer.rest) celebrate("cheer");
      }
      if (finished) celebrate("celebrate");
      break;
    }
    case "pets": {
      const group = z.array(pet).min(1).max(8).parse(v);
      const next = schema.parse({ ...state, pets: group });
      if (Buffer.byteLength(JSON.stringify(next)) > 4 * MB) throw Error();
      const all = files(group);
      let size = 0;
      for (const f of all) {
        const b = staged.get(f) ?? store.image(f);
        size += b.length;
        if (size > MAX - 4 * MB) throw Error();
      }
      for (const f of all) if (staged.has(f)) store.put(staged.get(f)!);
      staged.clear();
      state = next;
      sync();
      changed();
      break;
    }
    case "default":
      return store.defaults(randomUUID());
    case "play":
      doAction(findPet(v.id), v.action);
      break;
    case "quick":
      quick();
      break;
    case "pick": {
      const { filePaths } = await dialog.showOpenDialog(w, {
        properties: ["openFile", "multiSelections"],
        filters: [
          { name: "Images", extensions: ["png", "gif", "apng", "webp"] },
        ],
      });
      return filePaths.slice(0, 8).map((f) => stage(bounded(f, 8 * MB)));
    }
    case "urlImage": {
      if (key !== "studio" || busy) throw Error();
      busy = true;
      try {
        return stage(await downloadImage(v));
      } finally {
        busy = false;
      }
    }
    case "dropImage":
      if (v instanceof Uint8Array) return stage(Buffer.from(v));
      throw Error();
    case "savePrefs": {
      const { filePath } = await dialog.showSaveDialog(w, {
        defaultPath: "DakkuPet-settings.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (filePath)
        fs.writeFileSync(
          filePath,
          JSON.stringify({ version: 1, prefs: state.prefs }),
          { mode: 0o600, flush: true },
        );
      return !!filePath;
    }
    case "loadPrefs": {
      const { filePaths } = await dialog.showOpenDialog(w, {
        properties: ["openFile"],
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!filePaths.length) return false;
      const data = z
        .strictObject({ version: z.literal(1), prefs: settings })
        .parse(JSON.parse(bounded(filePaths[0], 8192).toString()));
      const answer = await dialog.showMessageBox(w, {
        type: "question",
        buttons: [msg("취소", "Cancel"), msg("적용", "Apply")],
        defaultId: 0,
        cancelId: 0,
        message: msg(
          "현재 화면과 타이머 설정을 바꿀까요?",
          "Replace appearance and timer settings?",
        ),
      });
      if (answer.response !== 1) return false;
      setPrefs({
        ...data.prefs,
        autoStart: state.prefs.autoStart,
        autoCheck: state.prefs.autoCheck,
        mode: state.prefs.mode,
        pass: false,
      });
      return true;
    }
    case "export": {
      const data =
        v === "backup"
          ? { type: "backup" as const, version: 1 as const, state }
          : {
              type: "pack" as const,
              version: 1 as const,
              pets: v === "all" ? state.pets : [findPet(v)],
            };
      const { filePath } = await dialog.showSaveDialog(w, {
        defaultPath: v === "backup" ? "DakkuPet-backup.zip" : "friends.pip",
        filters: [
          { name: "DakkuPet", extensions: [v === "backup" ? "zip" : "pip"] },
        ],
      });
      if (filePath) store.export(filePath, data);
      return !!filePath;
    }
    case "import": {
      if (busy) return;
      busy = true;
      try {
        const { filePaths } = await dialog.showOpenDialog(w, {
          properties: ["openFile"],
          filters: [{ name: "DakkuPet", extensions: ["zip", "pip"] }],
        });
        if (!filePaths.length) return;
        const data = await unpack(bounded(filePaths[0]));
        if (data.m.type !== v) throw Error();
        pending = data;
        return data.m.type === "pack" ? data.m.pets : data.m.state.pets;
      } finally {
        busy = false;
      }
    }
    case "cancel":
      pending = undefined;
      break;
    case "confirm": {
      if (!pending || v !== pending.m.type) throw Error();
      const { m, images } = pending;
      const next =
        m.type === "backup"
          ? schema.parse({
              ...m.state,
              prefs: {
                ...m.state.prefs,
                autoStart: state.prefs.autoStart,
                autoCheck: false,
                pass: false,
              },
              open: ["home"],
            })
          : schema.parse({
              ...state,
              pets: [
                ...state.pets,
                ...m.pets.map((p) => ({ ...p, id: randomUUID() })),
              ],
            });
      if (
        [...files(next.pets)].reduce(
          (n, k) => n + (images.get(k) ?? store.image(k)).length,
          0,
        ) >
        MAX - 4 * MB
      )
        throw Error();
      images.forEach(store.put);
      pending = undefined;
      if (m.type === "backup") {
        store.export(path.join(store.root, "pre-restore.zip"), {
          type: "backup",
          version: 1,
          state,
        });
        for (const [k, f] of wins) if (k !== "settings") f.destroy();
      }
      state = next;
      flush();
      sync();
      if (m.type === "backup") open();
      changed();
      return state.pets;
    }
    case "website":
      if (["guide", "download", "repo"].includes(v))
        await shell.openExternal(
          v === "repo"
            ? project
            : "https://etc.mo-zang.kr/" +
                (v === "guide" ? "manual.html" : "#" + platform.label),
        );
      break;
    case "latest":
      return latest();
    default:
      throw Error("Not allowed");
  }
}
import { identify } from "./pack";
const staged = new Map<string, Buffer>();
function stage(b: Buffer) {
  const name = identify(b);
  if (
    !staged.has(name) &&
    [...staged.values()].reduce((n, a) => n + a.length, b.length) > MAX
  )
    throw Error("limit");
  staged.set(name, b);
  return name;
}
async function boot() {
  state = await store.boot();
  app.on("before-quit", () => {
    quitting = true;
    for (const [k, w] of wins) position(k, w);
    flush();
    try {
      store.gc(state);
    } catch (err) {
      log(err);
    }
    globalShortcut.unregisterAll();
  });
  app.on("window-all-closed", () => {});
  app.on("activate", () => open());
  app.on("second-instance", () => open());
  process.on("unhandledRejection", log);
  session.defaultSession.setPermissionRequestHandler((_, permission, answer) =>
    answer(permission === "notifications"),
  );
  session.defaultSession.on("will-download", (e) => e.preventDefault());
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] },
    (_, cb) => cb({ cancel: true }),
  );
  ipcMain.handle("desk", async (e, op, v) => {
    const entry = [...wins].find(([, w]) => w.webContents === e.sender);
    if (
      !entry ||
      !e.senderFrame ||
      e.senderFrame !== e.sender.mainFrame ||
      e.senderFrame.url.split("?")[0] !== pathToFileURL(page).href
    )
      throw Error("Denied");
    try {
      return await request(entry[1], entry[0], op, v);
    } catch (err) {
      log(err);
      throw Error("DakkuPet: invalid input or operation unavailable");
    }
  });
  tray = new Tray(
    nativeImage
      .createFromPath(path.join(__dirname, "art/tray.png"))
      .resize({ width: platform.tray }),
  );
  tray.setToolTip("DakkuPet");
  tray.on("click", () => {
    if (!onMac) open();
  });
  globalShortcut.register("CommandOrControl+Shift+F8", rescue);
  for (const k of [...state.open]) if (state.prefs.mode !== "pets") open(k);
  if (!state.open.length && state.prefs.mode !== "pets") open();
  sync();
  const asked = path.join(store.root, "windows-startup-choice");
  if (
    process.platform === "win32" &&
    app.isPackaged &&
    !fs.existsSync(asked) &&
    !state.prefs.autoStart
  ) {
    const { response } = await dialog.showMessageBox({
      type: "question",
      title: "DakkuPet",
      message: msg(
        "Windows에 로그인할 때 다꾸펫를 함께 열까요?",
        "Open DakkuPet when you sign in to Windows?",
      ),
      detail: msg(
        "나중에 설정에서 바꿀 수 있어요. 무설치 파일은 먼저 보관할 폴더로 옮겨 주세요.",
        "You can change this in Settings. Keep the portable file in its permanent folder.",
      ),
      buttons: [
        msg("자동 실행 안 함", "No"),
        msg("시작 프로그램에 등록", "Launch at sign-in"),
      ],
      defaultId: 0,
      cancelId: 0,
    });
    try {
      if (response === 1) {
        setPrefs({ autoStart: true });
        flush();
      }
      fs.writeFileSync(asked, "1", { flag: "wx" });
    } catch (err) {
      log(err);
      dialog.showErrorBox(
        "DakkuPet",
        msg(
          "등록하지 못했어요. 설정에서 다시 시도해 주세요.",
          "Could not enable startup. Retry in Settings.",
        ),
      );
    }
  }
  const fitAll = () => {
    for (const w of wins.values()) {
      const r = w.getBounds();
      w.setBounds(fit(r, area(r)));
    }
  };
  screen.on("display-removed", fitAll);
  screen.on("display-metrics-changed", fitAll);
  setInterval(() => {
    timer();
    const hide =
      state.prefs.fullscreen &&
      [...wins].some(([k, w]) => !k.startsWith("pet_") && w.isFullScreen());
    if (hide !== full) {
      full = hide;
      sync();
    }
  }, 750);
  tick();
  if (state.prefs.autoCheck && !test)
    latest()
      .then((x) => {
        if (
          x.version.localeCompare(app.getVersion(), undefined, {
            numeric: true,
          }) > 0
        )
          new Notification({
            title: "DakkuPet",
            body:
              "v" +
              x.version +
              " " +
              msg("업데이트가 있어요", "update available"),
          }).show();
      })
      .catch(log);
}

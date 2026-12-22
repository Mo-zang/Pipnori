import { z } from "zod";
export const tools = [
  "notes",
  "tasks",
  "timer",
  "calendar",
  "clock",
  "calc",
  "day",
  "watch",
] as const;
export const motions = [
  "idle",
  "walk",
  "run",
  "dance",
  "jump",
  "rest",
  "sleep",
  "roll",
  "sit",
  "peek",
  "hang",
  "climb",
  "greet",
  "chase",
  "celebrate",
  "cheer",
] as const;
export const actions = [
  ...tools,
  "quick",
  "all",
  "random",
  "speech",
  "none",
  "menu",
  "studio",
  ...motions,
] as const;
export const panels = ["home", ...tools, "studio", "settings", "help"] as const;
export type Motion = (typeof motions)[number];
export type Panel = (typeof panels)[number];
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
export const assetKey = z.string().regex(/^[0-9a-f]{64}\.(gif|png|webp)$/);
const int = (min = 0, max = 100) => z.number().int().min(min).max(max);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const date = z.iso.date();
const time = int(0, 9999999999999);
export const clip = z
  .strictObject({
    file: assetKey,
    rate: z.number().min(0.25).max(3),
    repeat: int(0, 50),
    weight: int(),
    cols: int(1, 32),
    rows: int(1, 32),
    ms: int(25, 3000),
    region: z.tuple([int(), int(), int(1), int(1)]).optional(),
  })
  .refine(
    (c) =>
      c.cols * c.rows <= 240 &&
      (!c.region ||
        (c.region[0] + c.region[2] <= 100 && c.region[1] + c.region[3] <= 100)),
  );
export type Clip = z.infer<typeof clip>;
export const pet = z
  .strictObject({
    id,
    name: z.string().min(1).max(48),
    author: z.string().max(120),
    license: z.string().max(160),
    info: z.string().max(600),
    visible: z.boolean(),
    size: int(56, 280),
    speed: int(1, 250),
    frequency: int(),
    pattern: z.enum(["play", "calm", "stay"]),
    ax: int(),
    ay: int(),
    click: z.enum(actions),
    double: z.enum(actions),
    right: z.enum(actions),
    speech: z.string().max(200),
    clips: z.partialRecord(z.enum(motions), clip),
  })
  .refine((p) => !!p.clips.idle);
export type Pet = z.infer<typeof pet>;
export const settings = z.strictObject({
  lang: z.enum(["ko", "en"]),
  dark: z.boolean(),
  accent: color,
  top: z.boolean(),
  opacity: int(45),
  petOpacity: int(20),
  pass: z.boolean(),
  pause: z.boolean(),
  savePower: z.boolean(),
  fullscreen: z.boolean(),
  focusMode: z.boolean(),
  mode: z.enum(["both", "pets", "widgets"]),
  autoCheck: z.boolean(),
  autoStart: z.boolean(),
  work: int(1, 180),
  rest: int(1, 60),
});
export const prefs: z.infer<typeof settings> = {
  lang: "ko",
  dark: false,
  accent: "#ffb39c",
  top: true,
  opacity: 100,
  petOpacity: 100,
  pass: false,
  pause: false,
  savePower: false,
  fullscreen: true,
  focusMode: false,
  mode: "both",
  autoCheck: false,
  autoStart: false,
  work: 25,
  rest: 5,
};
export const colors = ["#fff1ad", "#ffd1da", "#c4efdf", "#d9ddff", "#ffdcba"];
const note = z.strictObject({
  id,
  text: z.string().max(30000),
  color,
  pin: z.boolean(),
});
const task = z.strictObject({
  id,
  text: z.string().min(1).max(300),
  date,
  priority: int(0, 2),
  repeat: z.enum(["once", "daily", "weekly"]),
  done: z.array(date).max(10000),
});
export type Task = z.infer<typeof task>;
const rect = z.strictObject({
  x: int(-100000, 100000),
  y: int(-100000, 100000),
  width: int(40, 5000),
  height: int(40, 5000),
});
export const schema = z
  .strictObject({
    v: z.literal(1),
    prefs: settings,
    pets: z.array(pet).min(1).max(8),
    notes: z.array(note).max(500),
    tasks: z.array(task).max(4000),
    events: z
      .array(
        z.strictObject({
          id,
          title: z.string().min(1).max(200),
          date,
          day: z.boolean(),
        }),
      )
      .max(3000),
    timer: z.strictObject({
      rest: z.boolean(),
      end: time,
      left: int(0, 10800),
      duration: int(1, 10800),
    }),
    worklog: z.array(z.strictObject({ date, minutes: int(1, 180) })).max(20000),
    watch: z.strictObject({ start: time, elapsed: time }),
    bounds: z.record(id, rect),
    open: z.array(z.enum(panels)).max(20),
  })
  .refine((s) => new Set(s.pets.map((p) => p.id)).size === s.pets.length);
export type State = z.infer<typeof schema>;
export function initial(pets: Pet[]): State {
  return {
    v: 1,
    prefs: { ...prefs },
    pets,
    notes: [],
    tasks: [],
    events: [],
    timer: { rest: false, end: 0, left: 1500, duration: 1500 },
    worklog: [],
    watch: { start: 0, elapsed: 0 },
    bounds: {},
    open: ["home"],
  };
}
export function newPet(key: string, file: string, name: string): Pet {
  return {
    id: key,
    name,
    author: "",
    license: "",
    info: "",
    visible: true,
    size: 132,
    speed: 70,
    frequency: 55,
    pattern: "play",
    ax: 50,
    ay: 100,
    click: "tasks",
    double: "notes",
    right: "menu",
    speech: "",
    clips: { idle: basic(file) },
  };
}
export function basic(file: string): Clip {
  return { file, rate: 1, weight: 60, repeat: 0, cols: 1, rows: 1, ms: 130 };
}
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function plus(date: string, n: number) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + n);
  return day(d);
}
export function delta(a: string, b: string) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
}
export function occurs(t: Task, d: string) {
  const diff = delta(d, t.date);
  return (
    diff === 0 ||
    (diff > 0 &&
      (t.repeat === "daily" || (t.repeat === "weekly" && diff % 7 === 0)))
  );
}
export function files(pets: Pet[]) {
  return new Set(
    pets.flatMap((p) => Object.values(p.clips).map((c) => c!.file)),
  );
}
export function eligible(
  p: Pet,
  peers: boolean,
  widgets: boolean,
  focus: boolean,
) {
  return motions.filter(
    (m) =>
      m !== "idle" &&
      m !== "celebrate" &&
      p.clips[m]?.weight &&
      (!["greet", "chase"].includes(m) || peers) &&
      (!["sit", "peek", "hang", "climb"].includes(m) || widgets) &&
      (m !== "cheer" || focus) &&
      (p.pattern !== "calm" ||
        ["rest", "sit", "sleep", "peek", "greet"].includes(m)) &&
      (p.pattern !== "stay" ||
        !["walk", "run", "chase", "climb", "sit", "peek", "hang"].includes(m)),
  );
}
export function fit(r: z.infer<typeof rect>, a: z.infer<typeof rect>) {
  const width = Math.min(a.width, r.width),
    height = Math.min(a.height, r.height);
  return {
    x: Math.round(Math.min(a.x + a.width - width, Math.max(a.x, r.x))),
    y: Math.round(Math.min(a.y + a.height - height, Math.max(a.y, r.y))),
    width,
    height,
  };
}

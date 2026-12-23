import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Pin,
  Copy,
  Search,
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Play,
  Pause,
  RotateCcw,
  CalendarDays,
  Flag,
  Repeat2,
  Star,
  Pencil,
  Flower2,
  ClipboardCheck,
  NotebookPen,
  AlarmClock,
  Calculator,
  Timer,
  Clock,
  CalendarHeart,
  StickyNote,
  Cat,
  Settings,
  BookOpen,
  Heart,
  ArrowUpRight,
} from "lucide-react";
import { colors, day, delta, occurs, plus, type Task } from "./model";
import { Btn, clock, uid, useDesk } from "./common";
import { call } from "./frames";
import { koreanHolidays } from "./holidays";
function useNow(ms = 1000) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (ms) {
      set(Date.now());
      const id = setInterval(() => set(Date.now()), ms);
      return () => clearInterval(id);
    }
  }, [ms]);
  return now;
}
export function Notes({ mini = false }: { mini?: boolean }) {
  const { s, l, put, toast } = useDesk();
  const [id, pick] = useState(s.notes[0]?.id),
    [q, search] = useState("");
  const list = s.notes
    .filter((n) => n.text.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.pin) - Number(a.pin));
  const note = mini ? s.notes[0] : (list.find((n) => n.id === id) ?? list[0]);
  const ref = useRef<HTMLTextAreaElement>(null);
  function create(text = "") {
    const n = { id: uid(), text, color: colors[0], pin: false };
    put({ notes: [n, ...s.notes] });
    pick(n.id);
    search("");
    requestAnimationFrame(() => ref.current?.focus());
  }
  useEffect(
    () =>
      window.pip.on((ev) => {
        if (ev === "new" && !mini) create();
      }),
    [s.notes],
  );
  function edit(a: Partial<typeof note>) {
    if (note)
      put({
        notes: s.notes.map((n) => (n.id === note.id ? { ...n, ...a } : n)),
      });
    else create(a.text || "");
  }
  const sheet = (
    <div
      className="paper"
      style={{ backgroundColor: note?.color || colors[0] }}
    >
      <textarea
        spellCheck={false}
        ref={ref}
        aria-label={l("메모 내용", "Memo")}
        maxLength={30000}
        value={note?.text || ""}
        placeholder={l(
          "잊지 말아야 할 일을 적어봐요.",
          "Something to remember…",
        )}
        onChange={(e) => edit({ text: e.target.value })}
      />
      <div className="line">
        <small>{l("자동 저장", "Auto-save")}</small>
        <span className="space" />
        {!mini && note && (
          <>
            <Btn
              icon={Pin}
              title={l("고정", "Pin")}
              active={note.pin}
              on={() => edit({ pin: !note.pin })}
            />
            <Btn
              icon={Trash2}
              title={l("삭제", "Delete")}
              on={() => {
                if (confirm(l("메모를 지울까요?", "Delete note?")))
                  put({ notes: s.notes.filter((n) => n !== note) });
              }}
            />
          </>
        )}
        <button
          className="copy"
          onClick={async () => {
            await call("copy", note?.text || "");
            toast(l("복사했어요", "Copied"));
          }}
        >
          <Copy size={13} />
          {l("복사", "Copy")}
        </button>
      </div>
    </div>
  );
  if (mini)
    return (
      <div className="quick">
        <h3>
          {l("빠른 메모", "Quick note")}
          <StickyNote className="lemon" size={18} />
          <span className="space" />
          <Btn
            icon={Plus}
            title={l("새 메모", "New note")}
            on={() => create()}
          />
        </h3>
        {sheet}
      </div>
    );
  return (
    <div className="notes">
      <div className="line">
        <Search size={17} />
        <input
          className="space"
          type="search"
          placeholder={l("메모 검색", "Search")}
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <Btn title={l("메모 추가", "Add")} icon={Plus} on={() => create()} />
      </div>
      <div className="split">
        <aside>
          {list.map((n) => (
            <button
              className={n === note ? "sel" : ""}
              key={n.id}
              onClick={() => pick(n.id)}
            >
              <i style={{ background: n.color }} />
              {n.pin && <Pin size={12} />}
              <span>{n.text.trim() || l("제목 없음", "Untitled")}</span>
            </button>
          ))}
        </aside>
        <div className="grow">
          {sheet}
          <div className="line swatches">
            {colors.map((c) => (
              <button
                key={c}
                title={c}
                aria-label={c}
                style={{ backgroundColor: c }}
                onClick={() => {
                  if (!note) {
                    const n = { id: uid(), text: "", color: c, pin: false };
                    put({ notes: [n, ...s.notes] });
                    pick(n.id);
                  } else edit({ color: c });
                }}
              >
                {(note?.color ?? colors[0]) === c && <Check size={14} />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
export function Tasks({ mini: _mini = false }: { mini?: boolean }) {
  const { s, l, put } = useDesk();
  const [date, set] = useState(day),
    [draft, edit] = useState<Task | null>(null),
    drag = useRef("");
  const list = s.tasks.filter((t) => occurs(t, date));
  const count = list.filter((t) => t.done.includes(date)).length;
  const week = Array.from(
    { length: 7 },
    (_, i) => s.tasks.filter((t) => t.done.includes(plus(date, -i))).length,
  ).reduce((a, b) => a + b);
  function save(v: Task) {
    put({
      tasks: s.tasks.some((t) => t.id === v.id)
        ? s.tasks.map((t) => (t.id === v.id ? v : t))
        : [...s.tasks, v],
    });
    edit(null);
  }
  const today = date === day();
  return (
    <div className="tasks">
      <h3>
        {today ? l("오늘의 할 일", "Today") : date.slice(5).replace("-", " / ")}
        <span className="count">
          {count}/{list.length}
        </span>
        <span className="space" />
        <Btn
          icon={ChevronLeft}
          title={l("전날", "Previous")}
          on={() => set(plus(date, -1))}
        />
        <Btn
          icon={CalendarDays}
          title={l("오늘", "Today")}
          on={() => set(day())}
        />
        <Btn
          icon={ChevronRight}
          title={l("다음 날", "Next")}
          on={() => set(plus(date, 1))}
        />
      </h3>
      <div className="scroll">
        {list.map((item) => {
          const done = item.done.includes(date);
          return (
            <div
              key={item.id}
              className={"todo " + (done ? "done" : "")}
              draggable
              onDragStart={() => (drag.current = item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const from = s.tasks.findIndex((t) => t.id === drag.current);
                if (from < 0) return;
                const ordered = s.tasks.slice();
                ordered.splice(
                  s.tasks.indexOf(item),
                  0,
                  ...ordered.splice(from, 1),
                );
                put({ tasks: ordered });
                drag.current = "";
              }}
            >
              <GripVertical className="handle" size={14} />
              <button
                role="checkbox"
                aria-checked={done}
                className="check"
                aria-label={item.text}
                onClick={() =>
                  save({
                    ...item,
                    done: done
                      ? item.done.filter((x) => x !== date)
                      : [...item.done, date],
                  })
                }
              >
                {done && <Check size={14} strokeWidth={3} />}
              </button>
              <button className="item" onClick={() => edit(item)}>
                {item.text}
              </button>
              {item.repeat !== "once" && <Repeat2 size={14} />}
              {!!item.priority && (
                <Flag
                  size={14}
                  fill={item.priority === 2 ? "#fd899d" : "#ffdc77"}
                />
              )}
              <Btn
                cls="hover"
                icon={Pencil}
                size={13}
                title={l("수정", "Edit")}
                on={() => edit(item)}
              />
            </div>
          );
        })}
        {!list.length && (
          <div className="empty">
            <ClipboardCheck size={34} />
            {l("오늘은 어떤 하루를 보낼까요?", "What’s on your mind?")}
          </div>
        )}
      </div>
      <div className="line">
        <button
          className="pink add"
          onClick={() =>
            edit({
              id: uid(),
              date,
              text: "",
              priority: 0,
              repeat: "once",
              done: [],
            })
          }
        >
          <Plus size={15} />
          {l("할 일 추가", "Add task")}
          <Flower2 className="flower" size={18} />
        </button>
        <span className="space" />
        <small>
          {l("7일", "7 days")} · {week}
          {l("개 완료", " done")}
        </small>
      </div>
      {draft && (
        <div className="shade">
          <form
            className="dialog"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.text.trim()) {
                set(draft.date);
                save({ ...draft, text: draft.text.trim() });
              }
            }}
          >
            <h3>{l("할 일", "Task")}</h3>
            <input
              autoFocus
              required
              value={draft.text}
              maxLength={300}
              aria-label={l("할 일 내용", "Task name")}
              onChange={(e) => edit({ ...draft, text: e.target.value })}
            />
            <div className="line">
              <input
                type="date"
                required
                value={draft.date}
                onChange={(e) => edit({ ...draft, date: e.target.value })}
              />
              <select
                value={draft.repeat}
                onChange={(e) =>
                  edit({ ...draft, repeat: e.target.value as Task["repeat"] })
                }
              >
                <option value="once">{l("한 번", "Once")}</option>
                <option value="daily">{l("매일", "Daily")}</option>
                <option value="weekly">{l("매주", "Weekly")}</option>
              </select>
              <select
                value={draft.priority}
                onChange={(e) => edit({ ...draft, priority: +e.target.value })}
              >
                {[
                  l("보통", "Normal"),
                  l("중요", "High"),
                  l("긴급", "Urgent"),
                ].map((w, i) => (
                  <option key={i} value={i}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="line">
              {s.tasks.find((t) => t.id === draft.id) && (
                <Btn
                  icon={Trash2}
                  title={l("삭제", "Delete")}
                  on={() => {
                    if (
                      confirm(
                        l(
                          "반복 일정을 포함해 지울까요?",
                          "Delete this task and repeats?",
                        ),
                      )
                    ) {
                      put({ tasks: s.tasks.filter((t) => t.id !== draft.id) });
                      edit(null);
                    }
                  }}
                />
              )}
              <span className="space" />
              <Btn
                icon={RotateCcw}
                title={l("취소", "Cancel")}
                on={() => edit(null)}
              />
              <button className="pink">{l("저장", "Save")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
export function TimerView({ mini = false }: { mini?: boolean }) {
  const { s, l, put, pref } = useDesk();
  const t = s.timer,
    now = useNow(t.end ? 400 : 0);
  const left = t.end ? Math.max(0, Math.ceil((t.end - now) / 1000)) : t.left;
  function reset(rest = t.rest) {
    const secs = 60 * (rest ? s.prefs.rest : s.prefs.work);
    put({ timer: { rest, end: 0, left: secs, duration: secs } });
  }
  const start = (
    <Btn
      icon={t.end ? Pause : Play}
      size={mini ? 18 : 26}
      cls="start"
      title={t.end ? l("일시정지", "Pause") : l("시작", "Start")}
      on={() =>
        put({
          timer: {
            ...t,
            end: t.end ? 0 : Date.now() + left * 1000,
            left: t.end
              ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000))
              : left,
          },
        })
      }
    />
  );
  const retry = (
    <Btn icon={RotateCcw} title={l("초기화", "Reset")} on={() => reset()} />
  );
  if (mini)
    return (
      <>
        <strong>{clock(left)}</strong>
        {start}
        {retry}
      </>
    );
  const total = (n: number) =>
    s.worklog
      .filter((x) => delta(day(), x.date) >= 0 && delta(day(), x.date) < n)
      .reduce((a, x) => a + x.minutes, 0);
  return (
    <div className="center timer">
      <div className="row buttons">
        {[l("집중", "Focus"), l("휴식", "Break")].map((k, i) => (
          <button
            key={k}
            className={t.rest === !!i ? "pink" : ""}
            onClick={() => reset(!!i)}
          >
            {k}
          </button>
        ))}
      </div>
      <strong>{clock(left)}</strong>
      <progress value={t.duration - left} max={t.duration} />
      <div className="line">
        {start}
        {retry}
      </div>
      <div className="line">
        {(["work", "rest"] as const).map((k, i) => (
          <label key={k}>
            {i ? l("휴식", "Break") : l("집중", "Focus")}{" "}
            <input
              type="number"
              min={1}
              max={i ? 60 : 180}
              disabled={!!t.end}
              value={s.prefs[k]}
              onChange={(e) =>
                pref({
                  [k]: Math.min(
                    i ? 60 : 180,
                    Math.max(1, Math.round(+e.target.value)),
                  ),
                })
              }
            />
            {l("분", "m")}
          </label>
        ))}
      </div>
      <small>
        {l("오늘", "Today")} {total(1)}
        {l("분", "m")} · {l("최근 7일", "7 days")} {total(7)}
        {l("분", "m")}
      </small>
    </div>
  );
}
function Calendar({ dd = false }: { dd?: boolean }) {
  const { s, l, put } = useDesk();
  const [date, set] = useState(day),
    [title, text] = useState(""),
    [id, select] = useState("");
  const month = date.slice(0, 7) + "-01",
    start = plus(month, -new Date(month + "T12:00:00").getDay());
  const firstYear = +start.slice(0, 4),
    lastYear = +plus(start, 41).slice(0, 4);
  const holidays = useMemo(() => {
    if (dd) return new Map<string, never>();
    const days = koreanHolidays(firstYear);
    if (firstYear !== lastYear)
      for (const [date, holiday] of koreanHolidays(lastYear))
        days.set(date, holiday);
    return days;
  }, [dd, firstYear, lastYear]);
  const selected = holidays.get(date);
  function move(dir: number) {
    const a = new Date(month + "T12:00:00");
    a.setMonth(a.getMonth() + dir);
    set(day(a));
  }
  return (
    <div className="scroll">
      <div className="line">
        <Btn
          icon={ChevronLeft}
          title={l("이전 달", "Previous month")}
          on={() => move(-1)}
        />
        <input
          type="date"
          value={date}
          onChange={(e) => set(e.target.value || day())}
        />
        <Btn
          title={l("다음 달", "Next month")}
          icon={ChevronRight}
          on={() => move(1)}
        />
        <button className="pink" onClick={() => set(day())}>
          {l("오늘", "Today")}
        </button>
      </div>
      {!dd && (
        <div className="month">
          {l("일월화수목금토", "SMTWTFS")
            .split("")
            .map((c, i) => (
              <small key={i}>{c}</small>
            ))}
          {Array.from({ length: 42 }, (_, i) => {
            const v = plus(start, i),
              holiday = holidays.get(v);
            const name = holiday && l(...holiday.name);
            return (
              <button
                key={v}
                title={name}
                aria-label={name ? v + " " + name : v}
                aria-pressed={v === date}
                className={
                  (v === date ? "sel " : "") +
                  (v.slice(0, 7) !== month.slice(0, 7) ? "dim " : "") +
                  (holiday ? "holiday " : "") +
                  (s.events.some((e) => v === e.date) ||
                  s.tasks.some((t) => occurs(t, v))
                    ? "marked"
                    : "")
                }
                onClick={() => set(v)}
              >
                <span>{+v.slice(-2)}</span>
                {holiday && <small>{l(...holiday.short)}</small>}
              </button>
            );
          })}
        </div>
      )}
      {selected && (
        <div className="holiday-name" role="status">
          <CalendarHeart size={15} aria-hidden />
          {l(...selected.name)}
        </div>
      )}
      <form
        className="line"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          put({
            events: [
              ...s.events.filter((v) => v.id !== id),
              { id: id || uid(), date, title, day: dd },
            ],
          });
          text("");
          select("");
        }}
      >
        <input
          className="space"
          maxLength={150}
          required
          value={title}
          onChange={(e) => text(e.target.value)}
          placeholder={dd ? l("기념일", "Occasion") : l("일정", "Event")}
        />
        <button className="pink">
          {id ? l("저장", "Save") : l("추가", "Add")}
        </button>
      </form>
      {s.events
        .filter((x) => x.day === dd && (dd || x.date === date))
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((x) => {
          const n = delta(day(), x.date);
          return (
            <div className="line entry" key={x.id}>
              <button
                className="space"
                onClick={() => {
                  text(x.title);
                  set(x.date);
                  select(x.id);
                }}
              >
                {x.title}
              </button>
              {dd && (
                <>
                  <small>{x.date}</small>
                  <b>{n ? "D" + (n > 0 ? "+" : "") + n : "D-Day"}</b>
                </>
              )}
              <Btn
                icon={Trash2}
                title={l("삭제", "Delete")}
                on={() => put({ events: s.events.filter((v) => v !== x) })}
              />
            </div>
          );
        })}
      {!dd &&
        s.tasks
          .filter((t) => occurs(t, date))
          .map((x) => (
            <p key={x.id}>
              {x.done.includes(date) ? "✓" : "·"} {x.text}
            </p>
          ))}
    </div>
  );
}
function Time({ watch }: { watch: boolean }) {
  const { s, l, put } = useDesk(),
    { start, elapsed } = s.watch,
    now = useNow(watch && start ? 70 : 1000);
  const duration = elapsed + (start ? Math.max(0, now - start) : 0);
  return (
    <div className="center clock">
      <small>
        {watch
          ? l("스톱워치", "Stopwatch")
          : new Date(now).toLocaleDateString(s.prefs.lang, {
              dateStyle: "full",
            })}
      </small>
      <strong>
        {watch
          ? clock(Math.floor(duration / 1000)) +
            "." +
            (Math.floor(duration / 100) % 10)
          : new Date(now).toLocaleTimeString("en-GB")}
      </strong>
      {watch && (
        <div className="line">
          <Btn
            icon={start ? Pause : Play}
            title={start ? l("정지", "Stop") : l("시작", "Start")}
            on={() =>
              put({
                watch: { start: start ? 0 : Date.now(), elapsed: duration },
              })
            }
          />
          <Btn
            icon={RotateCcw}
            title={l("초기화", "Reset")}
            on={() => put({ watch: { start: 0, elapsed: 0 } })}
          />
        </div>
      )}
    </div>
  );
}
const calculatorKeys = new Map([
  ["-", "−"],
  ["*", "×"],
  ["x", "×"],
  ["X", "×"],
  ["/", "÷"],
  [",", "."],
  ["Enter", "="],
  ["Backspace", "⌫"],
  ["Escape", "C"],
  ["Delete", "C"],
  ["Clear", "C"],
  ["c", "C"],
]);

function Calc() {
  const [value, show] = useState("0"),
    [a, set] = useState(0),
    [op, choose] = useState(""),
    [fresh, reset] = useState(true);
  function tap(k: string) {
    if (k === "C") {
      show("0");
      set(0);
      choose("");
      reset(true);
      return;
    }
    if (/[0-9.]/.test(k)) {
      const raw = fresh ? "0" : value;
      if (k === "000") {
        if (
          raw === "0" ||
          raw.length > 11 ||
          raw.includes("e") ||
          !Number.isFinite(+raw)
        )
          return;
        show(raw + k);
        reset(false);
        return;
      }
      if (k === "." && raw.includes(".")) return;
      show(((raw === "0" && k !== "." ? "" : raw) + k).slice(0, 14));
      reset(false);
      return;
    }
    if (k === "⌫") {
      if (fresh && op) return;
      const part = value.slice(0, -1);
      show(part && Number.isFinite(+part) ? part : "0");
      reset(false);
      return;
    }
    if (value === "Error") return;
    if (k === "±" || k === "%") {
      show(String(+value * (k === "±" ? -1 : 0.01)));
      return;
    }
    const b = Number(value),
      n =
        fresh && op
          ? a
          : op === "+"
            ? a + b
            : op === "−"
              ? a - b
              : op === "×"
                ? a * b
                : op === "÷"
                  ? a / b
                  : b;
    if (!Number.isFinite(n)) {
      show("Error");
      reset(true);
      choose("");
      return;
    }
    set(n);
    show(String(+n.toPrecision(12)));
    choose(k === "=" ? "" : k);
    reset(true);
  }
  const press = useEffectEvent((event: KeyboardEvent) => {
    const { key, target } = event;
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.isComposing
    )
      return;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.closest("input,textarea,select") ||
        (key === "Enter" && target.closest("header button")))
    )
      return;

    // Use key, not code: NumLock-off navigation and system shortcuts stay native.
    const k = /^[0-9.+%=C]$/.test(key) ? key : calculatorKeys.get(key);
    if (!k) return;
    // Enter must not also click the previously focused digit.
    event.preventDefault();
    if (!event.repeat || k === "⌫" || /^\d$/.test(k)) tap(k);
  });
  useEffect(() => {
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  return (
    <div className="calc">
      <div className="display">
        <output>
          {op} {value}
        </output>
        <button title="⌫" onClick={() => tap("⌫")}>
          ⌫
        </button>
      </div>
      {[..."C±%÷789×456−123+0", "000", ".", "="].map((k) => (
        <button key={k} onClick={() => tap(k)}>
          {k}
        </button>
      ))}
    </div>
  );
}
export function Widget({ name }: { name: string }) {
  const { t } = useDesk();
  switch (name) {
    case "notes":
      return <Notes />;
    case "tasks":
      return <Tasks />;
    case "timer":
      return <TimerView />;
    case "calendar":
    case "day":
      return <Calendar dd={name === "day"} />;
    case "watch":
    case "clock":
      return <Time watch={name === "watch"} />;
    case "calc":
      return <Calc />;
  }
  const items = {
    notes: NotebookPen,
    tasks: ClipboardCheck,
    timer: AlarmClock,
    calendar: CalendarDays,
    clock: Clock,
    calc: Calculator,
    day: CalendarHeart,
    watch: Timer,
    studio: Cat,
    settings: Settings,
    help: BookOpen,
    quick: Heart,
  };
  return (
    <div className="tools">
      {Object.entries(items).map(([k, I]) => (
        <button
          key={k}
          onClick={() => call(k === "quick" ? "quick" : "open", k)}
        >
          <I size={23} />
          {t(k)}
          <ArrowUpRight size={12} />
        </button>
      ))}
    </div>
  );
}
export function Stars() {
  const { s, l } = useDesk();
  const n =
    s.tasks.filter((t) => t.done.includes(day())).length +
    s.worklog.filter((x) => x.date === day()).length;
  return (
    <div
      className="stars"
      title={l(
        "오늘 완료한 할 일과 집중 횟수",
        "Tasks and focus sessions today",
      )}
    >
      {l("칭찬 스티커", "Gold stars")}
      <span>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            size={15}
            fill={i < n ? "#ffdf71" : "#fff9f4"}
            color={i < n ? "#a7773d" : "#d9b8bd"}
          />
        ))}
      </span>
    </div>
  );
}

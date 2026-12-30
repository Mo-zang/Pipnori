import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import {
  Minus,
  X,
  Maximize2,
  Star,
  Settings,
  NotebookPen,
  Timer,
  SquareCheckBig,
  ArrowUpRight,
  Cat,
  Expand,
  Heart,
  Sprout,
  Sparkles,
} from "lucide-react";
import { context, Btn, Range, Switch } from "./common";
import { Buddy } from "./pet";
import { Widget, Notes, Tasks, TimerView, Stars } from "./widgets";
import { Preferences, Studio } from "./studio";
import { call } from "./frames";
import type { State } from "./model";
import { label } from "./words";
import "@fontsource-variable/noto-sans-kr";
import "@fontsource-variable/nunito";
import "./style.css";
function Desk({ data }: { data: any }) {
  const [s, set] = useState<State>(data.state),
    [tab, select] = useState("tasks"),
    [tip, toast] = useState("");
  const p = s.prefs,
    k = data.key,
    home = k === "home",
    l = (ko: string, en: string) => (p.lang === "ko" ? ko : en),
    t = (key: string) => label(key, p.lang);
  const put = (d: Partial<State>) => {
    set((o) => ({ ...o, ...d }));
    call("set", d).catch(async () => set((await call("read")).state));
  };
  const pref = (d: Partial<State["prefs"]>) => call("prefs", d);
  useEffect(() => {
    const error = () =>
      toast(
        l(
          "형식, 용량 또는 권한을 확인해 주세요.",
          "Check format, size or permissions.",
        ),
      );
    window.addEventListener("failed", error);
    const off = window.pip.on((k, data) => {
      if (k === "state") set(data);
      if (k === "error") error();
    });
    return () => {
      off();
      window.removeEventListener("failed", error);
    };
  }, [p.lang]);
  useEffect(() => {
    if (tip) {
      const id = setTimeout(() => toast(""), 2500);
      return () => clearTimeout(id);
    }
  }, [tip]);
  const tabs = {
    notes: NotebookPen,
    tasks: SquareCheckBig,
    timer: Timer,
    more: Star,
  };
  return (
    <context.Provider value={{ s, put, pref, l, t, toast }}>
      <main
        data-theme={p.dark ? "dark" : "light"}
        className={home ? "home" : "single"}
        style={
          {
            "--accent": p.accent,
            opacity: data.os.startsWith("mac") ? p.opacity / 100 : 1,
          } as React.CSSProperties
        }
      >
        <header>
          <div className="traffic">
            {[X, Minus, Maximize2].map((icon, i) => (
              <Btn
                key={i}
                icon={icon}
                size={10}
                title={
                  [
                    [l("닫기", "Close")],
                    [l("최소화", "Minimize")],
                    [l("최대화", "Maximize")],
                  ][i][0]
                }
                on={() => call(["close", "min", "max"][i])}
              />
            ))}
          </div>
          <strong>
            <Sprout className="sprout" size={21} /> {home ? l("다꾸펫", "DakkuPet") : t(k)}{" "}
            <Sparkles className="lemon" size={16} />
          </strong>
          <div className="line">
            <Btn
              icon={Cat}
              title={t("studio")}
              on={() => call("open", "studio")}
            />
            <Btn
              icon={Settings}
              title={t("settings")}
              on={() => call("open", "settings")}
            />
          </div>
        </header>
        {home && (
          <nav>
            {Object.entries(tabs).map(([name, I]) => (
              <button
                key={name}
                className={name === tab ? "selected" : ""}
                onClick={() => select(name)}
                onDoubleClick={() => name !== "more" && call("open", name)}
              >
                <I size={19} />
                {t(name)}
              </button>
            ))}
          </nav>
        )}
        <section className="panel">
          {home && tab === "tasks" ? (
            <div className="duo">
              <Tasks mini />
              <Notes mini />
            </div>
          ) : k === "studio" ? (
            <Studio />
          ) : k === "settings" ? (
            <Preferences info={data} />
          ) : k === "help" ? (
            <iframe
              sandbox="allow-scripts"
              title={t("help")}
              src={"manual.html?lang=" + p.lang}
            />
          ) : (
            <Widget name={home ? tab : k} />
          )}
          {home && tab !== "more" && (
            <Btn
              cls="detach"
              title={l("별도 창으로 열기", "Pop out")}
              icon={ArrowUpRight}
              size={14}
              on={() => call("open", tab)}
            />
          )}
        </section>
        {home && (
          <footer>
            <div>
              <TimerView mini />
            </div>
            <div className="controls">
              <label>
                {l("항상 위에", "On top")}
                <Switch
                  title={l("항상 위에", "On top")}
                  checked={p.top}
                  on={() => pref({ top: !p.top })}
                />
              </label>
              <Range
                name={l("창 투명도", "Opacity")}
                min={45}
                value={p.opacity}
                set={(opacity) => pref({ opacity })}
              />
              <Range
                name={l("캐릭터 크기", "Pet size")}
                min={56}
                max={280}
                value={s.pets[0].size}
                set={(size) =>
                  call(
                    "pets",
                    s.pets.map((a, i) => (i ? a : { ...a, size })),
                  )
                }
              />
              <Btn
                icon={Expand}
                title={l("위치 복구", "Reset positions")}
                on={() => call("rescue")}
              />
            </div>
            <Stars />
          </footer>
        )}
        {tip && (
          <output className="toast">
            <Heart size={15} />
            {tip}
          </output>
        )}
      </main>
    </context.Provider>
  );
}
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
call("read").then((data) =>
  createRoot(document.getElementById("root")!).render(
    data.pet ? <Buddy initial={data} /> : <Desk data={data} />,
  ),
);

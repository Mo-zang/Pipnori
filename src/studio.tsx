import { useState } from "react";
import {
  Copy,
  Trash2,
  Plus,
  FileUp,
  Download,
  Upload,
  RotateCcw,
  Eye,
  EyeOff,
  Check,
  FileImage,
  FolderOpen,
  Link2,
} from "lucide-react";
import {
  motions,
  actions,
  basic,
  newPet,
  prefs,
  type Motion,
  type Pet,
  type State,
  type Clip,
} from "./model";
import { Btn, Range, Switch, uid, useDesk } from "./common";
import { call, Frames } from "./frames";
function Preview({ type, on }: { type: "pack" | "backup"; on?: () => void }) {
  const { l, toast } = useDesk();
  const [pending, set] = useState<Pet[]>();
  return (
    <>
      <button
        className="pink"
        onClick={async () => set(await call("import", type))}
      >
        <Upload size={15} />
        {type === "pack" ? l("팩 열기", "Open pack") : l("복원", "Restore")}
      </button>
      {pending && (
        <div className="shade">
          <div className="dialog">
            <h3>
              {type === "pack"
                ? l("데려올 친구", "Import friends")
                : l("현재 데이터가 교체됩니다", "Replace this desk?")}
            </h3>
            {pending.map((p, i) => (
              <div key={i} className="line preview">
                <Frames clip={p.clips.idle!} />
                <div>
                  <b>{p.name}</b>
                  <p>{p.info}</p>
                  <small>
                    {p.author} · {p.license}
                  </small>
                </div>
              </div>
            ))}
            <div className="line">
              <button
                onClick={() => {
                  set(undefined);
                  call("cancel");
                }}
              >
                {l("취소", "Cancel")}
              </button>
              <button
                className="pink"
                onClick={async () => {
                  await call("confirm", type);
                  set(undefined);
                  on?.();
                  toast(l("완료", "Done"));
                }}
              >
                {l("확인", "Confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
const list = (obj: Record<string, string>) =>
  Object.entries(obj).map(([id, x]) => (
    <option key={id} value={id}>
      {x}
    </option>
  ));
export function Studio() {
  const { s, l, t, toast } = useDesk();
  const [pos, index] = useState(0),
    [draft, edit] = useState<Pet>(),
    [motion, select] = useState<Motion>("idle");
  const [url, link] = useState<string>(),
    [loading, wait] = useState(false),
    [remote, preview] = useState(""),
    [problem, error] = useState(false);
  function showLink(value = "") {
    link(value);
    preview("");
    error(false);
  }
  const current = s.pets[pos] || s.pets[0],
    p = draft || current,
    clip = p.clips[motion];
  function update(part: Partial<Pet>) {
    edit({ ...p, ...part });
  }
  function playback(part: Partial<Clip>) {
    if (clip) update({ clips: { ...p.clips, [motion]: { ...clip, ...part } } });
  }
  async function save(group: Pet[], i = pos) {
    await call("pets", group);
    index(i);
    edit(undefined);
    toast(l("저장했어요", "Saved"));
  }
  const replace = (a: Pet) => s.pets.map((v) => (v.id === current.id ? a : v));
  async function add(keys: string[]) {
    if (!keys.length) return;
    if (keys.length + s.pets.length > 8) {
      toast(l("최대 8명까지 가능해요", "Up to 8 friends"));
      return;
    }
    await save(
      [
        ...s.pets,
        ...keys.map((f, i) =>
          newPet(uid(), f, l("친구 ", "Pal ") + (i + s.pets.length + 1)),
        ),
      ],
      s.pets.length,
    );
    select("idle");
  }
  function assign(f: string) {
    if (f) update({ clips: { ...p.clips, [motion]: basic(f) } });
  }
  async function drop(e: React.DragEvent) {
    e.preventDefault();
    const fs = Array.from(e.dataTransfer.files);
    const uri = (
      e.dataTransfer.getData("text/uri-list") ||
      e.dataTransfer.getData("text/plain")
    )
      .trim()
      .split(/\r?\n/)
      .find((s) => s.startsWith("https://"));
    if (uri && !fs.length) {
      showLink(uri);
      return;
    }
    if (!fs.length || fs.length > 8 || fs.some((f) => f.size > 8388608)) {
      toast(l("한 파일당 최대 8MB", "Max 8 MB per image"));
      return;
    }
    const keys = [];
    for (const f of fs)
      keys.push(await call("dropImage", new Uint8Array(await f.arrayBuffer())));
    if (keys.length > 1) return add(keys);
    assign(keys[0]);
  }
  const field = (
    title: string,
    k: "name" | "author" | "license" | "info" | "speech",
    maxLength: number,
  ) => (
    <label>
      {title}
      <input
        value={p[k]}
        maxLength={maxLength}
        onChange={(e) => update({ [k]: e.target.value })}
      />
    </label>
  );
  return (
    <div
      className="studio grow"
      onPaste={(e) => {
        if ((e.target as HTMLElement).matches("input, textarea")) return;
        const val = e.clipboardData.getData("text/plain").trim();
        if (val.startsWith("https://")) showLink(val);
      }}
    >
      {url !== undefined && (
        <div className="shade">
          <form
            role="dialog"
            aria-label={l("이미지 URL", "Image URL")}
            className="dialog"
            onSubmit={async (e) => {
              e.preventDefault();
              if (loading || remote) return;
              wait(true);
              error(false);
              try {
                preview(await window.pip.call("urlImage", url.trim()));
              } catch {
                error(true);
              } finally {
                wait(false);
              }
            }}
          >
            <h3>
              <Link2 size={18} />
              {l("이미지 URL", "Image URL")}
            </h3>
            <input
              autoFocus
              type="url"
              required
              maxLength={2048}
              aria-label="HTTPS URL"
              placeholder="https://…"
              value={url}
              disabled={loading}
              onChange={(e) => showLink(e.target.value)}
            />
            <small>
              {l(
                "가져오기를 누르면 해당 사이트에 한 번 접속해요. 공개 HTTPS 이미지 · 최대 8 MiB",
                "Fetch contacts the image host once. Public HTTPS images up to 8 MiB.",
              )}
            </small>
            {problem && (
              <p role="alert">
                {l(
                  "이미지를 받지 못했어요. 웹페이지가 아닌 이미지 원본 주소인지 확인해 주세요.",
                  "Could not load. Use a direct image URL, not a web page.",
                )}
              </p>
            )}
            {remote && (
              <div className="checker">
                <Frames clip={basic(remote)} />
              </div>
            )}
            <div className="line">
              <button
                type="button"
                disabled={loading}
                onClick={() => link(undefined)}
              >
                {l("취소", "Cancel")}
              </button>
              <span className="space" />
              {remote ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      assign(remote);
                      link(undefined);
                    }}
                  >
                    {t(motion)} · {l("교체", "Replace")}
                  </button>
                  <button
                    className="pink"
                    type="button"
                    disabled={s.pets.length >= 8}
                    onClick={async () => {
                      await add([remote]);
                      link(undefined);
                    }}
                  >
                    {l("새 친구 추가", "Add friend")}
                  </button>
                </>
              ) : (
                <button
                  type="submit"
                  disabled={!url.trim() || loading}
                  className="pink"
                >
                  {loading ? l("확인 중", "Loading") : l("가져오기", "Fetch")}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
      <div className="line wrap">
        <select
          className="space"
          aria-label={l("캐릭터", "Friend")}
          value={pos}
          onChange={(e) => {
            index(+e.target.value);
            edit(undefined);
            select("idle");
          }}
        >
          {s.pets.map((a, i) => (
            <option value={i} key={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <button className="pink" onClick={async () => add(await call("pick"))}>
          <Plus size={15} />
          {l("이미지 추가", "Add images")}
        </button>
        <button
          className="pink"
          onClick={() => showLink()}
          title={l("이미지 URL", "Image URL")}
        >
          <Link2 size={15} /> URL
        </button>
        <Preview type="pack" on={() => edit(undefined)} />
        <Btn
          icon={Download}
          title={l("전체 팩 내보내기", "Export all")}
          on={() => call("export", "all")}
        />
        <Btn
          icon={FolderOpen}
          title={l("한 명 내보내기", "Export selected")}
          on={() => call("export", current.id)}
        />
        <Btn
          icon={Copy}
          disabled={s.pets.length >= 8}
          title={l("복제", "Duplicate")}
          on={() =>
            save(
              [
                ...s.pets,
                { ...current, id: uid(), name: p.name.slice(0, 43) + " 2" },
              ],
              s.pets.length,
            )
          }
        />
        <Btn
          icon={Trash2}
          disabled={s.pets.length === 1}
          title={l("삭제", "Remove")}
          on={() => {
            if (confirm(l("이 친구를 지울까요?", "Remove this friend?")))
              save(
                s.pets.filter((v) => v.id !== current.id),
                0,
              );
          }}
        />
      </div>
      <div className="editor scroll">
        <div>
          <div
            className="checker"
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop}
          >
            <Frames clip={clip || p.clips.idle!} ax={p.ax} ay={p.ay} />
          </div>
          <div className="line">
            <select
              className="space"
              aria-label={l("동작", "Motion")}
              value={motion}
              onChange={(e) => select(e.target.value as Motion)}
            >
              {motions.map((m) => (
                <option key={m} value={m}>
                  {t(m)}
                  {p.clips[m] ? " •" : ""}
                </option>
              ))}
            </select>
            <Btn
              icon={FileImage}
              title={l("이미지 교체", "Replace image")}
              on={async () => assign((await call("pick"))[0])}
            />
            <Btn
              icon={Trash2}
              disabled={motion === "idle" || !clip}
              title={l("동작 삭제", "Remove motion")}
              on={() => {
                const clips = { ...p.clips };
                delete clips[motion];
                update({ clips });
              }}
            />
          </div>
          {clip ? (
            <>
              <Range
                name={l("재생 속도", "Playback") + " " + clip.rate + "×"}
                min={25}
                max={300}
                value={clip.rate * 100}
                set={(v) => playback({ rate: v / 100 })}
              />
              <Range
                name={l("선택 가중치", "Weight") + " " + clip.weight}
                value={clip.weight}
                set={(weight) => playback({ weight })}
              />
              <div className="pairs">
                {(["repeat", "cols", "rows", "ms"] as const).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        l("반복 (0: 원본)", "Loops (0: source)"),
                        l("시트 열", "Columns"),
                        l("시트 행", "Rows"),
                        l("프레임 ms", "Frame ms"),
                      ][i]
                    }
                    <input
                      key={clip.file + k + motion}
                      type="number"
                      min={[0, 1, 1, 25][i]}
                      max={[50, 32, 32, 3000][i]}
                      defaultValue={clip[k]}
                      onChange={(e) => {
                        if (e.target.validity.valid && e.target.value)
                          playback({ [k]: +e.target.value });
                      }}
                    />
                  </label>
                ))}
              </div>
            </>
          ) : (
            <small>
              {l("미등록 · 기본 대기 표시", "No clip · idle preview")}
            </small>
          )}
          <button
            className="pink"
            disabled={!!draft || !clip}
            onClick={() => call("play", { id: p.id, action: motion })}
          >
            {l("바탕화면에서 재생", "Play on desk")}
          </button>
        </div>
        <div className="fields">
          {field(l("이름", "Name"), "name", 48)}
          <label>
            {l("행동 패턴", "Pattern")}
            <select
              value={p.pattern}
              onChange={(e) =>
                update({ pattern: e.target.value as Pet["pattern"] })
              }
            >
              {list({
                play: l("활발", "Playful"),
                calm: l("차분", "Calm"),
                stay: l("제자리", "Stay"),
              })}
            </select>
          </label>
          {(["size", "speed", "frequency", "ax", "ay"] as const).map((k, i) => (
            <Range
              key={k}
              name={
                [
                  l("크기", "Size"),
                  l("이동 속도", "Speed"),
                  l("빈도", "Frequency"),
                  l("가로 기준", "Anchor X"),
                  l("세로 기준", "Anchor Y"),
                ][i] +
                " " +
                p[k]
              }
              min={[56, 1, 0, 0, 0][i]}
              max={[280, 250, 100, 100, 100][i]}
              value={p[k]}
              set={(v) => update({ [k]: v })}
            />
          ))}
          {(["click", "double", "right"] as const).map((k, i) => (
            <label key={k}>
              {
                [
                  l("클릭", "Click"),
                  l("더블클릭", "Double"),
                  l("우클릭", "Right click"),
                ][i]
              }
              <select
                value={p[k]}
                onChange={(e) => update({ [k]: e.target.value })}
              >
                {actions.map((a) => (
                  <option key={a} value={a}>
                    {t(a)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {field(l("응원 문구", "Message"), "speech", 200)}
          {field(l("제작자", "Author"), "author", 120)}
          {field(l("설명", "Description"), "info", 600)}
          {field(l("라이선스", "License"), "license", 160)}
        </div>
      </div>
      <div className="line">
        <Btn
          icon={p.visible ? Eye : EyeOff}
          title={l("표시 여부", "Visible")}
          on={() => update({ visible: !p.visible })}
        />
        <small>{p.visible ? l("표시", "Visible") : l("숨김", "Hidden")}</small>
        <button
          onClick={() => {
            const clean = newPet(current.id, p.clips.idle!.file, p.name);
            edit({
              ...clean,
              clips: p.clips,
              license: p.license,
              author: p.author,
              info: p.info,
            });
          }}
        >
          <RotateCcw size={14} />
          {l("설정 초기화", "Reset")}
        </button>
        <span className="space" />
        <button disabled={!draft} onClick={() => edit(undefined)}>
          {l("취소", "Cancel")}
        </button>
        <button
          className="pink"
          disabled={!draft || !p.name.trim()}
          onClick={() => save(replace(p))}
        >
          <Check size={15} />
          {l("적용", "Apply")}
        </button>
      </div>
    </div>
  );
}
export function Preferences({
  info,
}: {
  info: { os: string; prod: boolean; version: string };
}) {
  const { s, pref, l, t, toast } = useDesk(),
    p = s.prefs;
  const [latest, show] = useState<{ version: string; notes: string }>();
  const [error, fail] = useState(false);
  const toggles: Partial<Record<keyof State["prefs"], string>> = {
    top: l("항상 위에", "Always on top"),
    dark: l("다크 모드", "Dark mode"),
    pass: l("캐릭터 클릭 통과", "Click through"),
    pause: l("움직임 일시 정지", "Pause motion"),
    savePower: l("절전 모드", "Battery saver"),
    focusMode: l("집중 중 숨기기", "Hide in focus"),
    fullscreen: l("위젯 전체 화면에서 숨기기", "Hide on fullscreen widget"),
    autoStart: l("로그인할 때 실행", "Launch at login"),
    autoCheck: l("시작할 때 업데이트 확인", "Check updates on launch"),
  };
  return (
    <div className="scroll preferences">
      <h3>{l("나만의 책상", "My desk")}</h3>
      <div className="line wrap">
        <select
          value={p.lang}
          onChange={(e) => pref({ lang: e.target.value as "ko" | "en" })}
        >
          <option value="ko">한국어</option>
          <option value="en">English</option>
        </select>
        <select
          value={p.mode}
          onChange={(e) => pref({ mode: e.target.value as typeof p.mode })}
        >
          {list({
            both: l("함께 표시", "Show both"),
            pets: l("캐릭터만", "Pets"),
            widgets: l("위젯만", "Widgets"),
          })}
        </select>
        {["#ffb39c", "#f3aabc", "#9dd9c6", "#b7b4ed", "#efbe80"].map((c) => (
          <button
            key={c}
            aria-label={c}
            className="swatch"
            style={{ background: c }}
            onClick={() => pref({ accent: c })}
          >
            {p.accent === c && <Check size={15} />}
          </button>
        ))}
        <input
          type="color"
          value={p.accent}
          onChange={(e) => pref({ accent: e.target.value })}
        />
      </div>
      <div className="pairs">
        {Object.entries(toggles).map(([k, name]) => (
          <div key={k} className="line">
            {name}
            <span className="space" />
            {!info.prod && k === "autoStart" ? (
              <small>{l("설치본 전용", "Installed app only")}</small>
            ) : (
              <Switch
                checked={!!p[k as keyof typeof p]}
                title={name!}
                on={() => pref({ [k]: !p[k as keyof typeof p] })}
              />
            )}
          </div>
        ))}
        <Range
          name={l("위젯 투명도", "Widget opacity")}
          min={45}
          value={p.opacity}
          set={(opacity) => pref({ opacity })}
        />
        <Range
          name={l("캐릭터 투명도", "Pet opacity")}
          min={20}
          value={p.petOpacity}
          set={(petOpacity) => pref({ petOpacity })}
        />
      </div>
      <div className="line wrap">
        <button className="pink" onClick={() => call("rescue")}>
          <RotateCcw size={15} />
          {l("위치·클릭 복구", "Recover positions")}
        </button>
        <button onClick={() => pref(prefs)}>
          {l("기본 설정", "Reset settings")}
        </button>
      </div>
      <h3>{l("데이터 · 기기 안에만 저장", "Local data")}</h3>
      <div className="line wrap">
        <button className="pink" onClick={() => call("export", "backup")}>
          <Download size={15} />
          {l("전체 백업", "Back up")}
        </button>
        <Preview type="backup" />
        <button
          onClick={async () => {
            if (await call("savePrefs"))
              toast(l("설정을 저장했어요", "Settings saved"));
          }}
        >
          {l("설정 내보내기", "Export settings")}
        </button>
        <button
          onClick={async () => {
            if (await call("loadPrefs"))
              toast(l("설정을 가져왔어요", "Settings loaded"));
          }}
        >
          {l("설정 가져오기", "Import settings")}
        </button>
        <button onClick={() => call("open", "help")}>{t("help")}</button>
      </div>
      <h3>
        DakkuPet {info.version} · {info.os}
      </h3>
      <div className="line wrap">
        <button
          onClick={async () => {
            try {
              show(await call("latest"));
              fail(false);
            } catch {
              fail(true);
            }
          }}
        >
          <FileUp size={14} />
          {l("업데이트 확인", "Check releases")}
        </button>
        <button onClick={() => call("website", "download")}>
          {l("다운로드 페이지", "Downloads")}
        </button>
        <span className="space" />
        <button onClick={() => call("quit")}>{l("완전 종료", "Quit")}</button>
      </div>
      {error && (
        <p>{l("정식 릴리스를 확인하지 못했어요.", "Release unavailable.")}</p>
      )}
      {latest && (
        <p>
          v{latest.version} {latest.notes}
        </p>
      )}
    </div>
  );
}

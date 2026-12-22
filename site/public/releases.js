window.addEventListener("hashchange", () => {
  if (location.hash === "#install")
    document.getElementById("install").open = true;
});
const get = (id) => document.getElementById(id);
function add(parent, tag, label, cls = "") {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = label;
  parent.append(el);
  return el;
}
const platforms = {
  "win-x64": "Windows 10/11 x64",
  "mac-arm64": "macOS · Apple Silicon",
  "mac-x64": "macOS · Intel",
  "mac-universal": "macOS · Universal",
};
async function render() {
  const r = await fetch("/api/releases");
  if (!r.ok) throw Error();
  const { enabled, stale, releases } = await r.json();
  get("links").hidden = !enabled;
  const release = releases.find((x) => !x.preview);
  const note = get("release");
  note.textContent = release
    ? release.tag +
      " · " +
      release.date +
      " · 다운로드 " +
      release.assets.reduce((n, a) => n + a.count, 0).toLocaleString() +
      "회"
    : stale
      ? "지금은 배포 정보를 불러올 수 없어요."
      : "첫 정식 버전을 준비하고 있어요. Windows 10/11 x64와 macOS용으로 선보일 예정입니다.";
  if (stale && release) note.textContent += " · 마지막으로 확인한 정보입니다.";
  if (release) {
    const os = navigator.userAgent;
    const priority = Object.hasOwn(platforms, location.hash.slice(1))
      ? location.hash.slice(1)
      : /Windows/.test(os)
        ? "win-x64"
        : /Macintosh/.test(os)
          ? "mac-universal"
          : "";
    for (const [key, name] of Object.entries(platforms).sort(
      ([a], [b]) => Number(b === priority) - Number(a === priority),
    )) {
      const files = release.assets
        .filter((a) => a.platform === key)
        .sort((a, b) => a.ext.localeCompare(b.ext));
      if (!files.length) continue;
      const el = add(get("packages"), "article", "", "build");
      el.id = key;
      add(el, "h3", name);
      for (const a of files) {
        add(
          el,
          "a",
          a.ext.toUpperCase() +
            " 다운로드 · " +
            (a.bytes / 1048576).toFixed(1) +
            " MB ↓",
          "file",
        ).href = a.url;
        add(el, "code", "SHA-256 " + a.sha);
      }
    }
  }
  for (const x of releases) {
    const d = add(get("history"), "details", "");
    add(
      d,
      "summary",
      (x.preview
        ? "시험판 "
        : x === release
          ? "최신 변경 사항 "
          : "이전 버전 ") +
        x.tag +
        " · " +
        x.date,
    );
    add(d, "pre", x.notes);
    for (const f of x.assets)
      add(d, "a", platforms[f.platform] + " " + f.ext).href = f.url;
  }
}
render().catch(
  () => (get("release").textContent = "지금은 배포 정보를 불러올 수 없어요."),
);

import { createContext, useContext } from "react";
import type { State } from "./model";
import type { LucideIcon } from "lucide-react";
export type Desk = {
  s: State;
  put: (p: Partial<State>) => void;
  pref: (p: Partial<State["prefs"]>) => void;
  l: (ko: string, en: string) => string;
  t: (k: string) => string;
  toast: (s: string) => void;
};
export const context = createContext<Desk>(null!);
export const useDesk = () => useContext(context);
export const uid = () => crypto.randomUUID();
export const clock = (sec: number) =>
  [
    ...(sec >= 3600 ? [Math.floor(sec / 3600)] : []),
    Math.floor(sec / 60) % 60,
    sec % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function Btn({
  icon: I,
  title,
  on,
  active = false,
  size = 16,
  cls = "",
  disabled = false,
}: {
  icon: LucideIcon;
  title: string;
  on: () => unknown;
  active?: boolean;
  size?: number;
  cls?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"icon " + cls + (active ? " active" : "")}
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={on}
    >
      <I aria-hidden size={size} />
    </button>
  );
}
export function Range({
  name,
  value,
  min = 0,
  max = 100,
  set,
}: {
  name: string;
  value: number;
  min?: number;
  max?: number;
  set: (n: number) => void;
}) {
  return (
    <label className="range">
      {name}
      <input
        type="range"
        aria-label={name}
        value={value}
        min={min}
        max={max}
        title={String(value)}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export function Switch({
  checked,
  on,
  title,
}: {
  checked: boolean;
  on: () => unknown;
  title: string;
}) {
  return (
    <button
      className="toggle"
      role="switch"
      aria-checked={checked}
      title={title}
      aria-label={title}
      onClick={on}
    >
      <i />
    </button>
  );
}

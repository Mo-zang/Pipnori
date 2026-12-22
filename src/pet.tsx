import { useEffect, useRef, useState } from "react";
import type { Pet, State, Motion } from "./model";
import { call, Frames } from "./frames";
export function Buddy({
  initial,
}: {
  initial: { pet: Pet; prefs: State["prefs"] };
}) {
  const [{ pet, prefs }, set] = useState(initial),
    [name, pose] = useState<Motion>("idle"),
    [speech, say] = useState("");
  const gesture = useRef({ x: 0, y: 0, drag: false, held: false }),
    click = useRef<number>(0);
  useEffect(() => {
    let timer = 0;
    const off = window.pip.on((event, data) => {
      if (event === "pet") set(data);
      if (event === "motion") pose(data);
      if (
        event === "speech" ||
        (event === "motion" && ["cheer", "celebrate"].includes(data))
      ) {
        say(
          event === "speech"
            ? data
            : pet.speech ||
                (prefs.lang === "ko"
                  ? data === "cheer"
                    ? "힘내자!"
                    : "잘했어!"
                  : "You got this!"),
        );
        clearTimeout(timer);
        timer = window.setTimeout(() => say(""), 2400);
      }
    });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [pet.speech, prefs.lang]);
  return (
    <div
      className="buddy"
      data-motion={name}
      style={{ opacity: prefs.petOpacity / 100 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        gesture.current = {
          x: e.screenX,
          y: e.screenY,
          drag: false,
          held: true,
        };
        call("grab");
      }}
      onPointerMove={(e) => {
        const g = gesture.current;
        if (!g.held) return;
        if (Math.hypot(g.x - e.screenX, g.y - e.screenY) > 5) g.drag = true;
        if (g.drag) call("move");
      }}
      onPointerUp={(e) => {
        if (e.button !== 0 || !gesture.current.held) return;
        const g = gesture.current;
        g.held = false;
        call("drop");
        if (g.drag) return;
        if (click.current) {
          clearTimeout(click.current);
          click.current = 0;
          call("click", "double");
        } else
          click.current = window.setTimeout(() => {
            click.current = 0;
            call("click", "click");
          }, 260);
      }}
      onPointerCancel={() => {
        gesture.current.held = false;
        call("drop");
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        call("click", "right");
      }}
    >
      <Frames
        clip={pet.clips[name] || pet.clips.idle!}
        ax={pet.ax}
        ay={pet.ay}
        paused={prefs.pause}
        power={prefs.savePower}
        onEnd={() => call("ended")}
      />
      {speech && <span className="bubble">{speech}</span>}
    </div>
  );
}

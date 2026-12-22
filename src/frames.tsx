import { useEffect, useRef, useState } from "react";
import type { Clip } from "./model";
/// <reference types="@types/dom-webcodecs" />
export const call = async <T = any,>(
  op: string,
  data?: unknown,
): Promise<T> => {
  try {
    return await window.pip.call(op, data);
  } catch (e) {
    window.dispatchEvent(new Event("failed"));
    throw e;
  }
};
export function Frames({
  clip,
  ax = 50,
  ay = 100,
  paused = false,
  power = false,
  onEnd,
}: {
  clip: Clip;
  ax?: number;
  ay?: number;
  paused?: boolean;
  power?: boolean;
  onEnd?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [failed, setFailed] = useState(false);
  const end = useRef(onEnd);
  end.current = onEnd;
  const freeze = useRef(paused);
  freeze.current = paused;
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d")!;
    let disposed = false,
      job = 0,
      decoder: ImageDecoder | undefined;
    const cache = new Map<number, VideoFrame>();
    function clean() {
      disposed = true;
      clearTimeout(job);
      for (const f of cache.values()) f.close();
      cache.clear();
      decoder?.close();
    }
    const begin = async () => {
      setFailed(false);
      const data = await call<Uint8Array>("image", clip.file);
      if (disposed) return;
      const type = "image/" + clip.file.split(".").pop();
      decoder = new ImageDecoder({
        data: new Uint8Array(data),
        type,
        preferAnimation: true,
      });
      await decoder.tracks.ready;
      if (disposed) return;
      const track = decoder.tracks.selectedTrack!;
      const sheet = clip.rows * clip.cols,
        frames = sheet > 1 ? sheet : track.frameCount;
      if (frames < 1 || frames > 600) throw Error();
      const repeats =
        clip.repeat || (sheet > 1 ? Infinity : track.repetitionCount + 1);
      const limit = power ? 8 : 24;
      let index = 0,
        loop = 0,
        bytes = 0,
        started = false;
      const next = async () => {
        if (disposed || !decoder) return;
        if (started && (freeze.current || document.hidden)) {
          job = window.setTimeout(run, 350);
          return;
        }
        const n = sheet > 1 ? 0 : index;
        let frame = cache.get(n);
        if (!frame) {
          const d = await decoder.decode({ frameIndex: n });
          if (disposed) {
            d.image.close();
            return;
          }
          frame = d.image;
          const size = frame.displayWidth * frame.displayHeight * 4;
          if (size > 16777216) {
            frame.close();
            throw Error();
          }
          if (bytes + size <= limit * 1024 * 1024 || sheet > 1) {
            cache.set(n, frame);
            bytes += size;
          }
        }
        const [x, y, w, h] = clip.region ?? [0, 0, 100, 100];
        const fw = frame.displayWidth / 100,
          fh = frame.displayHeight / 100;
        const sw = (fw * w) / clip.cols,
          sh = (fh * h) / clip.rows;
        const scale = el.width / Math.max(sw, sh),
          dw = sw * scale,
          dh = sh * scale;
        ctx.clearRect(0, 0, el.width, el.height);
        ctx.imageSmoothingQuality = "high";
        const cell = sheet > 1 ? index : 0;
        ctx.drawImage(
          frame,
          fw * x + (cell % clip.cols) * sw,
          fh * y + Math.floor(cell / clip.cols) * sh,
          sw,
          sh,
          ((el.width - dw) * ax) / 100,
          ((el.height - dh) * ay) / 100,
          dw,
          dh,
        );
        const delay = Math.max(
          power ? 85 : 20,
          (sheet > 1 ? clip.ms : (frame.duration || 100000) / 1000) / clip.rate,
        );
        if (!cache.has(n)) frame.close();
        started = true;
        if (frames === 1) return;
        if (++index >= frames) {
          index = 0;
          if (++loop >= repeats) {
            job = window.setTimeout(() => end.current?.(), delay);
            return;
          }
        }
        job = window.setTimeout(run, delay);
      };
      function run() {
        next().catch(() => {
          if (!disposed) setFailed(true);
        });
      }
      run();
    };
    begin().catch(() => {
      if (!disposed) setFailed(true);
    });
    return clean;
  }, [JSON.stringify(clip), ax, ay, power]);
  return (
    <>
      <canvas ref={ref} width="540" height="540" />
      {failed && <b role="alert">!</b>}
    </>
  );
}

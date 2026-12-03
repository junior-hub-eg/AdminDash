"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";

/**
 * A first-visit tour: an arrow points at each part of the page with a short note (English text, translated with t()).
 * Used by the student dashboard, the mentor area and the admin dashboard (a copy lives in the Frontend repo, components/shared/SiteTour.tsx).
 */
export interface TourStop {
  /** The `data-tour` value to point at; none = a note in the middle of the screen. */
  target?: string;
  title: string;
  body: string;
}

const REPLAY_KEY = "jh-tour-replay";
const REPLAY_EVENT = "jh-tour-replay";

/**
 * "Replay tour" (in the account menu): shows the tour again from the start. The caller also opens the dashboard;
 * the tour there picks the request up, whether it is already open (the event) or opens next (the flag).
 */
export function replayTour() {
  try {
    sessionStorage.setItem(REPLAY_KEY, "1");
  } catch {
    // No storage: only a tour already on screen can hear the event.
  }
  window.dispatchEvent(new Event(REPLAY_EVENT));
}

/** Whether a replay was asked for; it is used up once read. Without storage, only the event itself counts. */
function takeReplay(fromEvent: boolean) {
  try {
    if (sessionStorage.getItem(REPLAY_KEY) !== "1") return false;
    sessionStorage.removeItem(REPLAY_KEY);
    return true;
  } catch {
    return fromEvent;
  }
}

const PAD = 6;
const GAP = 14;
const ARROW = 34;
const CARD_W = 320;

type Rect = { left: number; top: number; width: number; height: number };
type Side = "below" | "above" | "end" | "start" | "center";

/**
 * The first element with this marker that is shown (not hidden by the layout, not off the side of the screen).
 * It may be below the fold: `reveal` scrolls to it.
 */
function findTarget(target: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`);
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth) return el;
  }
  return null;
}

/**
 * Scrolls a stop into view without moving fixed-size frames: only a scrolling list around it (a long sidebar)
 * and the window scroll. scrollIntoView would also scroll overflow-hidden frames and push the top bar away.
 */
function reveal(el: HTMLElement) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const overflow = getComputedStyle(p).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && p.scrollHeight > p.clientHeight) {
      const box = p.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // Near the edges counts as hidden too: a sidebar footer is often drawn over the end of the list.
      const edge = Math.min(160, box.height / 4);
      if (r.top < box.top + edge / 4 || r.bottom > box.bottom - edge) p.scrollTop += r.top - box.top - box.height / 3;
      break;
    }
  }
  const r = el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) window.scrollBy({ top: r.top - window.innerHeight / 3 });
}

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);

/** Where the note goes next to the target: below, above, beside, or in the middle when nothing fits. */
function place(rect: Rect | null, cardH: number, rtl: boolean) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_W, vw - 32);
  const clampX = (x: number) => Math.max(16, Math.min(x, vw - w - 16));
  const clampY = (y: number) => Math.max(16, Math.min(y, vh - cardH - 16));
  if (!rect) return { side: "center" as Side, left: (vw - w) / 2, top: (vh - cardH) / 2, w };

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const room = ARROW + GAP;
  if (rect.top + rect.height + room + cardH < vh) return { side: "below" as Side, left: clampX(cx - w / 2), top: rect.top + rect.height + room, w };
  if (rect.top - room - cardH > 0) return { side: "above" as Side, left: clampX(cx - w / 2), top: rect.top - room - cardH, w };
  // Beside it: the reading side first ("end" is right in English, left in Arabic).
  const right = rect.left + rect.width + room + w < vw;
  const left = rect.left - room - w > 0;
  if (rtl ? left : right) return { side: "end" as Side, left: rtl ? rect.left - room - w : rect.left + rect.width + room, top: clampY(cy - cardH / 2), w };
  if (rtl ? right : left) return { side: "start" as Side, left: rtl ? rect.left + rect.width + room : rect.left - room - w, top: clampY(cy - cardH / 2), w };
  return { side: "center" as Side, left: (vw - w) / 2, top: vh - cardH - 24, w };
}

/**
 * Runs the tour once: `storageKey` remembers in this browser that it was finished or skipped.
 * Each stop points at the first shown element marked `data-tour="<target>"`; stops with nothing shown are skipped.
 */
export function SiteTour({ stops: allStops, enabled, storageKey }: { stops: TourStop[]; enabled: boolean; storageKey: string }) {
  const { t, dir } = useI18n();
  const rtl = dir === "rtl";
  const doneKey = storageKey;
  const [stops, setStops] = useState<TourStop[] | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(200);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Starts once the page has drawn its parts: the first time, or again when "Replay tour" asked for it.
  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    const start = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setStops(allStops.filter((s) => !s.target || findTarget(s.target)));
        setIndex(0);
      }, delay);
    };
    const onReplay = () => {
      if (takeReplay(true)) start(300);
    };

    let seen = false;
    try {
      seen = localStorage.getItem(doneKey) === "done";
    } catch {
      // No storage (private window): show the tour, it just won't be remembered.
    }
    if (takeReplay(false) || !seen) start(900);
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(REPLAY_EVENT, onReplay);
    };
  }, [enabled, doneKey, allStops]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(doneKey, "done");
    } catch {
      // ignore
    }
    setStops(null);
  }, [doneKey]);

  const stop = stops?.[index];
  const last = !!stops && index === stops.length - 1;
  const next = useCallback(() => (last ? finish() : setIndex((i) => i + 1)), [last, finish]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  // Follows the target while the page moves (resize, scroll, sidebar collapsing).
  useEffect(() => {
    if (!stop) return;
    const el = stop.target ? findTarget(stop.target) : null;
    if (el) reveal(el);
    const measure = () => {
      const r = stop.target ? findTarget(stop.target)?.getBoundingClientRect() : null;
      const nextRect = r ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
      setRect((prev) => (sameRect(prev, nextRect) ? prev : nextRect));
      const h = cardRef.current?.offsetHeight;
      if (h) setCardH((prev) => (prev === h ? prev : h));
    };
    const frame = window.requestAnimationFrame(measure);
    const timer = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [stop]);

  useEffect(() => {
    if (!stop) return;
    nextRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) next();
      else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stop, rtl, next, back, finish]);

  if (!stops || !stop) return null;

  const pos = place(stop.target ? rect : null, cardH, rtl);
  const Arrow = { below: ArrowUp, above: ArrowDown, end: rtl ? ArrowRight : ArrowLeft, start: rtl ? ArrowLeft : ArrowRight, center: ArrowDown }[pos.side];
  let arrowStyle: CSSProperties | null = null;
  if (rect && stop.target && pos.side !== "center") {
    const cx = rect.left + rect.width / 2 - ARROW / 2;
    const cy = rect.top + rect.height / 2 - ARROW / 2;
    const physicalLeft = (pos.side === "end") !== rtl; // the note is on the right of the target
    arrowStyle =
      pos.side === "below"
        ? { left: cx, top: rect.top + rect.height + GAP / 2 }
        : pos.side === "above"
          ? { left: cx, top: rect.top - GAP / 2 - ARROW }
          : physicalLeft
            ? { left: rect.left + rect.width + GAP / 2, top: cy }
            : { left: rect.left - GAP / 2 - ARROW, top: cy };
  }
  const nudge = pos.side === "below" || pos.side === "above" ? "jh-tour-bounce-y" : "jh-tour-bounce-x";

  return createPortal(
    <div dir={dir} className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-labelledby="jh-tour-title" aria-describedby="jh-tour-body">
      <style>{`
        @keyframes jh-tour-y { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
        @keyframes jh-tour-x { 0%,100% { transform: translateX(0) } 50% { transform: translateX(-6px) } }
        .jh-tour-bounce-y { animation: jh-tour-y 1s ease-in-out infinite }
        .jh-tour-bounce-x { animation: jh-tour-x 1s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) { .jh-tour-bounce-y, .jh-tour-bounce-x { animation: none } }
      `}</style>

      {/* Clicks on the page wait until the tour ends; the hole shows the part being explained. */}
      {rect && stop.target ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-2xl ring-4 ring-[#7fdcb8] transition-all duration-300"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(10, 30, 55, 0.55)",
          }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-[rgba(10,30,55,0.55)]" />
      )}

      {arrowStyle && (
        <div aria-hidden className="pointer-events-none fixed text-[#7fdcb8] drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]" style={{ ...arrowStyle, width: ARROW, height: ARROW }}>
          <Arrow className={`h-full w-full ${nudge}`} strokeWidth={3} />
        </div>
      )}

      <div
        ref={cardRef}
        className="fixed rounded-2xl bg-white p-4 text-[#14365a] shadow-[0_18px_50px_rgba(10,30,55,0.35)] transition-[left,top] duration-300"
        style={{ left: pos.left, top: pos.top, width: pos.w }}
      >
        <div className="flex items-start gap-2">
          <h2 id="jh-tour-title" className="flex-1 text-base font-bold">
            {t(stop.title)}
          </h2>
          <button type="button" onClick={finish} aria-label={t("Skip tour")} className="-me-1 -mt-1 grid size-8 place-items-center rounded-full text-[#14365a]/60 hover:bg-[#eef2f6]">
            <X className="size-4" />
          </button>
        </div>
        <p id="jh-tour-body" className="mt-1 text-sm leading-relaxed text-[#14365a]/80">
          {t(stop.body)}
        </p>
        <div className="mt-4 flex items-center gap-2">
          <span className="text-xs font-semibold text-[#14365a]/50" dir="ltr">
            {index + 1} / {stops.length}
          </span>
          <span className="flex-1" />
          {index === 0 ? (
            <button type="button" onClick={finish} className="rounded-full px-3 py-1.5 text-sm font-semibold text-[#14365a]/70 hover:bg-[#eef2f6]">
              {t("Skip")}
            </button>
          ) : (
            <button type="button" onClick={back} className="rounded-full px-3 py-1.5 text-sm font-semibold text-[#14365a]/70 hover:bg-[#eef2f6]">
              {t("Back")}
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={next}
            className="rounded-full bg-[#12939b] px-4 py-1.5 text-sm font-bold text-white hover:bg-[#0f7a81]"
          >
            {last ? t("Finish") : index === 0 ? t("Start tour") : t("Next")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

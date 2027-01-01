"use client";

// PORTFOLIO-OWNED wrapper around the synced <Sawgrass17> scene (not touched by
// scripts/sync-sawgrass.sh). Replaces the standalone repo's dev HUD
// (SAT / TRACE / SPLAT / PROPS) with a visitor HUD: pin selector, outcome
// legend, hovered-shot card, landing-dot replay.
//
// Also owns the frame loop: <Sawgrass17> creates its own <Canvas> and takes no
// children, so the loop is driven from outside through R3F's root registry
// (_roots, keyed by canvas element). Off-screen => frameloop "never".

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { _roots, addAfterEffect } from "@react-three/fiber";
import { Sawgrass17 } from "./Sawgrass17";
import { PIN_COLORS } from "./parts/Pin";
import { REAL_SHOTS_2025 } from "@/data/sawgrass17-real-shots-2025";
import { OUTCOME_COLOR } from "@/lib/golf/types";
import type { Shot, PinPosition } from "@/lib/golf/types";

const PINS: PinPosition[] = ["sunday", "thursday", "friday", "saturday"];
const OUTCOMES = ["birdie", "par", "bogey", "double+", "water"] as const;

function rootFor(host: HTMLElement | null) {
  const canvas = host?.querySelector("canvas");
  return canvas ? _roots.get(canvas) : undefined;
}

export interface Sawgrass17EmbedProps {
  /** Play the cinematic camera sweep on first render. */
  intro?: boolean;
  /** Fires once the scene's suspense (HDR, textures) has resolved and it has drawn. */
  onReady?: () => void;
}

// Live prefers-reduced-motion: re-renders if the visitor changes the OS setting mid-visit.
const REDUCE_MOTION = "(prefers-reduced-motion: reduce)";
function subscribeReduceMotion(onChange: () => void) {
  const mql = window.matchMedia(REDUCE_MOTION);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}
const readReduceMotion = () => window.matchMedia(REDUCE_MOTION).matches;

export default function Sawgrass17Embed({ intro = true, onReady }: Sawgrass17EmbedProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [pin, setPin] = useState<PinPosition>("sunday");
  const [hovered, setHovered] = useState<Shot | null>(null);
  const onHover = useCallback((s: Shot | null) => setHovered(s), []);
  const [replay, setReplay] = useState<Shot | null>(null);
  const [grabbed, setGrabbed] = useState(false);
  // Reduced-motion visitors get a still camera: no auto-rotate, no chase-cam replay.
  const reduceMotion = useSyncExternalStore(subscribeReduceMotion, readReduceMotion, () => false);
  // Picked = a shot chosen while reduced motion is on: its card is shown instead of
  // the chase-cam replay, which flies the camera for several seconds.
  const [picked, setPicked] = useState<Shot | null>(null);
  const onSelect = useCallback(
    (s: Shot) => (reduceMotion ? setPicked(s) : setReplay(s)),
    [reduceMotion],
  );
  const onReplayDone = useCallback(() => setReplay(null), []);
  const shots = useMemo(() => REAL_SHOTS_2025.filter((s) => s.pin === pin), [pin]);
  const card = hovered ?? picked;
  // A replay in flight stops if reduced motion turns on (ReplayRig's unmount restores the camera).
  const activeReplay = reduceMotion ? null : replay;
  const autoRotate = !grabbed && !activeReplay && !reduceMotion;

  // Hover state lives here, so every dot hovered re-renders this component. Memoizing
  // the scene element lets React skip the whole <Canvas> subtree (one tracer per shot)
  // unless something the scene actually uses has changed.
  const scene = useMemo(
    () => (
      <Sawgrass17
        shots={shots}
        pin={pin}
        onHoverShot={onHover}
        intro={intro}
        onSelectShot={onSelect}
        replayShot={activeReplay}
        onReplayDone={onReplayDone}
        autoRotate={autoRotate}
      />
    ),
    [shots, pin, onHover, intro, onSelect, activeReplay, onReplayDone, autoRotate],
  );

  // Ready = the Scene subtree has committed (it sets scene.background), plus a
  // few frames so the first visible frame is not a half-uploaded one.
  useEffect(() => {
    let frames = 0;
    let done = false;
    const unsub = addAfterEffect(() => {
      if (done) return;
      const root = rootFor(hostRef.current);
      if (!root || !root.store.getState().scene.background) return;
      if (++frames >= 3) {
        done = true;
        // Touch: OrbitControls sets touch-action:none on the canvas, which
        // traps page scrolling. pan-y hands vertical swipes back to the
        // browser (page scrolls); horizontal drags still orbit. Applied here,
        // after OrbitControls has connected, so it is not overwritten.
        if (window.matchMedia("(pointer: coarse)").matches) {
          const canvas = hostRef.current?.querySelector("canvas");
          if (canvas) canvas.style.touchAction = "pan-y";
        }
        onReady?.();
      }
    });
    return () => unsub();
  }, [onReady]);

  // Pause rendering while off-screen; resume when visible again.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        const root = rootFor(host);
        if (!root) return;
        root.store.getState().setFrameloop(entry.isIntersecting ? "always" : "never");
      },
      { threshold: 0 },
    );
    io.observe(host);
    return () => io.disconnect();
  }, []);

  // Let the mouse wheel scroll the page instead of zooming the camera: stop the
  // event in the capture phase before OrbitControls (listening on the canvas)
  // sees it. Default is not prevented, so the page still scrolls.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const stop = (e: WheelEvent) => e.stopPropagation();
    host.addEventListener("wheel", stop, { capture: true });
    return () => host.removeEventListener("wheel", stop, { capture: true });
  }, []);

  return (
    <div
      ref={hostRef}
      role="group"
      aria-label={`3D model of TPC Sawgrass hole 17 with ${shots.length} THE PLAYERS 2025 tee shots, ${pin} pin. Drag to orbit. Use the shot list to replay a shot.`}
      className="absolute inset-0"
      // Only a press on the canvas counts as grabbing the scene; pin buttons and the HUD
      // sit in this same box and their events bubble up here too.
      onPointerDown={(e) => {
        if (e.target instanceof HTMLCanvasElement) setGrabbed(true);
      }}
    >
      {scene}

      {/* Keyboard / screen-reader path to the shots: the landing dots live on a
          <canvas> and can't take focus. Hidden until focused, so the mouse view is unchanged. */}
      <label className="sr-only" htmlFor="sawgrass17-shot-select">Replay a tee shot</label>
      <select
        id="sawgrass17-shot-select"
        value={(activeReplay ?? picked)?.id ?? ""}
        onChange={(e) => {
          const shot = shots.find((s) => s.id === e.target.value);
          if (shot) onSelect(shot);
          else { setReplay(null); setPicked(null); }
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:bottom-12 focus:left-3 focus:z-20 focus:max-w-[calc(100%-1.5rem)] focus:border focus:border-accent focus:bg-black/85 focus:px-2 focus:py-1 focus:font-mono focus:text-[11px] focus:text-white"
      >
        <option value="">Replay a tee shot ({shots.length}, {pin} pin)</option>
        {shots.map((s) => (
          <option key={s.id} value={s.id}>
            {s.player}, {s.carryYds} yds, {s.outcome}
          </option>
        ))}
      </select>
      <p className="sr-only" aria-live="polite">
        {activeReplay
          ? `Replaying ${activeReplay.player}: ${activeReplay.carryYds} yards, ${activeReplay.outcome}.`
          : picked
            ? `${picked.player}: ${picked.carryYds} yards, ${picked.outcome}.`
            : ""}
      </p>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 border sm:top-3 sm:bottom-auto border-white/10 bg-black/60 px-2 py-1 font-mono text-[9px] uppercase tracking-widest text-white/60 backdrop-blur-sm">
        Shot data: pgatour.com · THE PLAYERS 2025
      </div>

      <div className="absolute top-2 right-2 left-2 z-10 flex flex-wrap justify-end gap-1 sm:top-3 sm:right-3 sm:left-auto sm:max-w-[70%] sm:gap-1.5">
        {PINS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => { setPin(p); setReplay(null); setPicked(null); }}
            aria-pressed={pin === p}
            className={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[10px] sm:tracking-widest backdrop-blur-sm transition-colors ${
              pin === p
                ? "border-accent bg-black/60 text-accent"
                : "border-white/15 bg-black/50 text-white/60 hover:text-white"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: PIN_COLORS[p] }} />
            {p}
          </button>
        ))}
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden flex-wrap gap-3 border border-white/10 bg-black/60 px-3 py-1.5 backdrop-blur-sm sm:flex">
        {OUTCOMES.map((o) => (
          <span key={o} className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-white/65">
            <span className="h-2 w-2 rounded-full" style={{ background: OUTCOME_COLOR[o] }} />
            {o}
          </span>
        ))}
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 z-10 font-mono text-[9px] uppercase tracking-widest text-white/50">
        {card ? (
          <div className="border bg-black/70 px-3 py-2 text-left normal-case tracking-normal" style={{ borderColor: `${OUTCOME_COLOR[card.outcome]}66` }}>
            <div className="font-semibold uppercase tracking-widest" style={{ color: OUTCOME_COLOR[card.outcome] }}>
              {card.outcome}
            </div>
            <div className="mt-0.5 text-[11px] text-white/75">
              {card.player} &middot; {card.carryYds} yds{card.club ? ` · ${card.club}` : ""}
            </div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-widest text-white/45">
              {reduceMotion ? "Click a landing dot for details" : "Click a landing dot to replay"}
            </div>
          </div>
        ) : (
          <span className="hidden sm:inline">{shots.length} tee shots &middot; {pin} pin &middot; drag to orbit</span>
        )}
      </div>
    </div>
  );
}

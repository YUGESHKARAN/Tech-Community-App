import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  TbSun,
  TbTrophy,
  TbCode,
  TbCalendarEvent,
  TbChevronDown,
  TbArrowDown,
} from "react-icons/tb";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/jersey-10/400.css";

import event1 from "../../assets/events/event-bytes-16x9.png";
import event2 from "../../assets/events/event-slug-16x9.png";

/* Demo data: replace with your events API.
   `image` is the admin-uploaded cover URL; leave empty to show the fallback. */
const UPCOMING = [
  {
    id: 1,
    type: "contest",
    name: "Bytes Contest",
    date: "Dec 22",
    status: "Coming Soon",
    title: "Bytes Base Innovate 2.0 - 2026",
    meta: "Coming Soon...",
    image: event1,
    href: "/home",
  },
  {
    id: 2,
    type: "challenge",
    name: "Summer Challenge",
    date: "May 18",
    status: "Coming Soon",
    title: "Summer Challenge 2027",
    meta: "Coming Soon...",
    image: event2,
    href: "/home",
  },
];

const TYPE_ICON = { challenge: TbSun, contest: TbTrophy, hackathon: TbCode };

const MONO = { fontFamily: "'JetBrains Mono', ui-monospace, Menlo, monospace" };

/* ---------- Pixel horizon background ---------- */
const STEP = 8; // width of one hill "pixel"

// base height and wave size are fractions of the header height
const HILLS = [
  { base: 0.13, amp: 0.04, color: "#0f2a2a", phase: 0 },
  { base: 0.085, amp: 0.03, color: "#0d3a30", phase: 2.1 },
  { base: 0.045, amp: 0.02, color: "#0a4a38", phase: 4.3 },
];

// Height of one hill at position x
const hillHeight = ({ base, amp, phase }, x, width, height) => {
  const scale = Math.min(height, width < 768 ? 360 : 400); // lower hills keep the chips clear
  const t = x / width;
  const wave =
    Math.sin(t * 11 + phase) * 0.6 + Math.sin(t * 29 + phase * 2) * 0.4;
  const raw = scale * (base * (0.55 + 0.9 * t * t) + amp * wave);
  return Math.max(0, Math.round(raw / STEP) * STEP);
};

// Repeatable "random", so the stars stay put on every redraw
const noise = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function PixelHorizon() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      const box = (x, y, w, h, color, alpha) => {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        ctx.fillRect(x, y, w, h);
      };

      // Stepped hills, rising toward the right
      HILLS.forEach((hill) => {
        for (let x = 0; x < width; x += STEP) {
          const h = hillHeight(hill, x, width, height);
          if (!h) continue;
          box(x, height - h, STEP, h, hill.color, 0.85);
          box(x, height - h, STEP, 2, "#34d399", 0.35); // lit edge
        }
      });
    };

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

/* ---------- Twinkling stars, shooting star, summit flag ---------- */
const TICK = 100; // ms per frame: stepped motion, like a game sprite
const TRAIL = 8; // pixels in the shooting star's tail
const FLIGHT = 18; // frames a shooting star stays on screen

function PixelSky() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let tick = 0;
    let timer = null;
    let onScreen = true;
    let shot = null; // { x, y, start }
    let nextShot = 30; // first one after 3 seconds

    const box = (x, y, size, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillRect(x, y, size, size);
    };

    // Flag on the hill at the right edge, clear of the banner
    const drawFlag = (animate) => {
      const x = Math.floor((width - 28) / STEP) * STEP;
      const top =
        height -
        Math.max(...HILLS.map((hill) => hillHeight(hill, x, width, height)));

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#a7f3d0";
      ctx.fillRect(x + 2, top - 32, 3, 32); // pole

      ctx.fillStyle = "#34d399";
      for (let col = 0; col < 5; col++) {
        // the ripple travels away from the pole
        const lift =
          animate && col > 0 && (col - Math.floor(tick / 3) + 400) % 4 < 2
            ? 2
            : 0;
        ctx.fillRect(x + 5 + col * 4, top - 32 + lift, 4, 12);
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#a7f3d0";
      const animate = !reducedMotion.matches;

      for (let i = 0; i < 90; i++) {
        const x = Math.floor((noise(i, 1) * width) / 4) * 4;
        const y = Math.floor((noise(i, 2) * height * 0.7) / 4) * 4;
        let alpha = 0.12 + 0.35 * noise(i, 3) ** 3;

        // every third star twinkles, each at its own pace
        if (animate && i % 3 === 0) {
          const period = 20 + Math.floor(noise(i, 4) * 30);
          const phase = (tick + Math.floor(noise(i, 5) * period)) % period;
          if (phase < 3) alpha = 0.85;
          else if (phase < 6) alpha = 0.45;
        }
        box(x, y, 3, alpha);
      }

      if (animate && shot) {
        const age = tick - shot.start;
        const fade = Math.min(1, (FLIGHT - age) / 6);
        for (let k = 0; k < TRAIL; k++) {
          const step = age - k * 0.4;
          if (step < 0) break;
          const x = Math.round((shot.x - step * 22) / 4) * 4;
          const y = Math.round((shot.y + step * 2.5) / 4) * 4;
          box(x, y, k === 0 ? 5 : 4, fade * (0.9 - k * 0.1));
        }
      }

      drawFlag(animate);
    };

    const step = () => {
      tick += 1;
      if (shot && tick - shot.start >= FLIGHT) shot = null;
      if (tick >= nextShot) {
        // stays in the strip above the headline
        shot = {
          x: width * (0.45 + Math.random() * 0.5),
          y: 8 + Math.random() * (width < 768 ? 4 : 20),
          start: tick,
        };
        nextShot = tick + 80 + Math.floor(Math.random() * 20); // every 8-10s
      }
      draw();
    };

    // run only while visible and motion is allowed
    const sync = () => {
      const run = onScreen && !document.hidden && !reducedMotion.matches;
      if (run && !timer) timer = setInterval(step, TICK);
      if (!run && timer) {
        clearInterval(timer);
        timer = null;
      }
      draw();
    };

    const resize = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    });
    resize.observe(canvas);

    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    visibility.observe(canvas);

    document.addEventListener("visibilitychange", sync);
    reducedMotion.addEventListener("change", sync);
    sync();

    return () => {
      clearInterval(timer);
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reducedMotion.removeEventListener("change", sync);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

function HomeHeader({ events = UPCOMING, onScrollDown }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);
  const count = events?.length || 0;

  // Autoplay (pauses on hover)
  useEffect(() => {
    if (paused || count < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(t);
  }, [paused, count]);

  if (!count) return null;

  const go = (dir) => setIndex((i) => (i + dir + count) % count);

  const onTouchStart = (e) => (touchX.current = e.touches[0].clientX);
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  return (
    <section
      style={MONO}
      className="relative mx-auto flex max-w-[1800px] items-center overflow-hidden rounded-lg border-white/[0.08] bg-[#0b0f19] md:rounded-xl md:border lg:min-h-[440px] xl:min-h-[470px]"
    >
      <PixelHorizon />
      <PixelSky />

      <div className="relative grid w-full items-center gap-4 md:gap-8 p-5 pb-28 md:p-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_520px] xl:px-14 2xl:grid-cols-[minmax(0,1fr)_600px]">
        {/* ---------- Left ---------- */}
        <div className="min-w-0 max-w-2xl">
          <span className="inline-flex items-center gap-2.5 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-xs font-medium uppercase tracking-[0.14em] text-emerald-400 md:text-[13px]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 motion-reduce:animate-none" />
            Coming soon
          </span>

          <h1
            style={{ fontFamily: "'Jersey 10', 'JetBrains Mono', monospace" }}
            className="md:mt-5 mt-2 text-[48px] font-normal leading-none tracking-[0.01em] text-slate-100 md:text-[56px] xl:text-[72px] xl:leading-[0.95]"
          >
            Build your product
            <br className="hidden sm:block" /> this summer
          </h1>

          <p className="md:mt-4 mt-2 max-w-xl text-[13px] leading-[1.8] text-slate-400 md:text-sm xl:text-[15px]">
            Seasonal challenges, contests and hackathons open soon. Earn bonus
            XP and climb the leaderboard from day one.
          </p>

          <p className="md:mt-6 mt-4 text-[10px] md:text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500">
            Upcoming programs
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5 md:gap-3">
            {events.map((ev, i) => {
              const Icon = TYPE_ICON[ev.type] || TbCalendarEvent;
              const active = i === index;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-pressed={active}
                  className={`inline-flex h-[30px] md:min-h-[40px] items-center gap-2.5 rounded-lg border px-3.5 text-[11px] md:text-[13px] transition-colors ${
                    active
                      ? "border-emerald-400 bg-emerald-500/10"
                      : "border-white/[0.1] bg-[#0b0f19] hover:border-white/[0.22]"
                  }`}
                >
                  <Icon
                    className={`text-base ${active ? "text-emerald-400" : "text-slate-400"}`}
                  />
                  <span
                    className={`font-medium ${active ? "text-emerald-300" : "text-slate-200"}`}
                  >
                    {ev.name}
                  </span>
                  <span className="tabular-nums text-slate-500">{ev.date}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ---------- Right: carousel ---------- */}
        <div className="relative">
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#080b14]"
          >
            {events.map((ev, i) => {
              const visible = i === index;
              return (
                <Link
                  key={ev.id}
                  to={ev.href || "/events"}
                  tabIndex={visible ? 0 : -1}
                  aria-hidden={!visible}
                  className={`absolute inset-0 block transition-opacity duration-500 ${
                    visible ? "opacity-100" : "pointer-events-none opacity-0"
                  }`}
                >
                  {ev.image ? (
                    <img
                      src={ev.image}
                      alt={ev.title}
                      loading={i === 0 ? "eager" : "lazy"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <PixelHorizon />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-[#080b14]/95 via-[#080b14]/20 to-transparent" />

                  <span className="absolute left-4 top-4 rounded-md border border-white/20 bg-black/50 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-200">
                    {ev.status}
                  </span>

                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h3 className="line-clamp-1 text-sm font-bold tracking-tight text-slate-100 md:text-base xl:text-lg">
                      {ev.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-2 pr-16 text-xs text-slate-300 md:text-[13px]">
                      <TbCalendarEvent className="shrink-0 text-slate-400" />
                      <span className="truncate">{ev.meta}</span>
                    </p>
                  </div>
                </Link>
              );
            })}

            {count > 1 && (
              <div className="absolute bottom-5 right-4 flex items-center gap-1.5">
                {events.map((ev, i) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Show ${ev.title}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      i === index
                        ? "w-5 bg-emerald-400"
                        : "w-2 bg-white/30 hover:bg-white/50"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Scroll Down Indicator */}
      <button
        type="button"
        onClick={onScrollDown}
        aria-label="Scroll down to explore posts"
        className="
          absolute bottom-7 left-1/2 z-20
          -translate-x-1/2
          group inline-flex items-center gap-3
          rounded-full
          border border-emerald-400/20
          bg-[#101820]/80
          px-4 py-2.5
          text-slate-400
          shadow-[0_4px_20px_rgba(0,0,0,0.25)]
          backdrop-blur-md
          transition-all duration-300 ease-out
          hover:border-emerald-400/50
          hover:bg-emerald-400/[0.08]
          hover:text-emerald-300
          hover:shadow-[0_0_22px_rgba(16,185,129,0.12)]
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-emerald-400
          motion-reduce:transition-none
        "
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">
          Scroll down
        </span>

        <span className="flex items-center justify-center transition-transform duration-300 group-hover:translate-y-1">
          <TbArrowDown  className="text-emerald-400 md:text-sm text-xs " />
        </span>
      </button>
    </section>
  );
}

export default HomeHeader;

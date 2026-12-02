"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { MapShapes } from "@/lib/geo";
import { chapterSentences, type NarrationFile, type ShortBorough, type ShortData } from "@/lib/short";
import { count, money, vsLondon } from "@/lib/format";
import { useTooltip } from "./Tooltip";

export type { ShortData } from "@/lib/short";

/** Reading pace: a chapter lasts one second per 15 characters of caption, plus one. */
const CHARS_PER_SECOND = 15;

/** How far a move that starts at `from` seconds has got at time t, 0 to 1, eased out. */
const moved = (t: number, from: number, len = 0.6) => {
  const p = Math.max(0, Math.min(1, (t - from) / len));
  return 1 - Math.pow(1 - p, 3);
};

interface Chapter {
  label: string;
  headline: ReactNode;
  sentences: string[];
  source: string;
  /** Draws the chapter at time t (seconds); t = Infinity is the chapter whole. */
  scene: (t: number, cue: (word: string) => number) => ReactNode;
}

export function VisualShort({ data, narration }: { data: ShortData & { map: MapShapes }; narration?: NarrationFile }) {
  const chapters = useChapters(data);
  // Each chapter's timing comes from its recorded narration when there is one that matches the
  // caption text exactly, and otherwise from a steady reading pace.
  const timing = useMemo(
    () =>
      chapters.map((c, i) => {
        const text = c.sentences.join(" ");
        let pos = 0;
        const offsets = c.sentences.map((s) => {
          const j = text.indexOf(s, pos);
          pos = j + s.length;
          return j;
        });
        const rec = narration?.chapters[i];
        const audio = rec && rec.text === text && rec.charTimes.length === text.length ? rec : null;
        const at = (ch: number) => (audio ? audio.charTimes[Math.min(ch, text.length - 1)] : ch / CHARS_PER_SECOND);
        return {
          text,
          audio,
          starts: offsets.map(at),
          duration: audio ? audio.duration + 0.8 : text.length / CHARS_PER_SECOND + 1,
          cue: (word: string) => at(Math.max(0, text.indexOf(word))),
        };
      }),
    [chapters, narration],
  );
  const runtime = Math.round(timing.reduce((a, b) => a + b.duration, 0) / 5) * 5;

  const [cur, setCur] = useState(0);
  const [t, setT] = useState(Infinity);
  const [playing, setPlaying] = useState(false);
  const [begun, setBegun] = useState(false);
  const [captions, setCaptions] = useState(false); // captions start off; the CC button turns them on
  const [sound, setSound] = useState(true);
  const canSpeak = useCanSpeak();
  const reduced = useReducedMotion();
  const tRef = useRef(Infinity);
  const setTime = useCallback((v: number) => {
    tRef.current = v;
    setT(v);
  }, []);
  const hasRecording = timing.some((x) => x.audio);
  const canSound = hasRecording || canSpeak;

  // Recorded narration (ElevenLabs, made by `npm run narration`). One audio element is reused,
  // because iPhone Safari only lets an element play on its own once a tap has started it.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playAudio = useCallback(
    (i: number, at: number) => {
      const rec = timing[i]?.audio;
      if (!rec) return;
      const a = audioRef.current ?? (audioRef.current = new Audio());
      const src = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/narration/${rec.file}`;
      if (!a.src.endsWith(src)) a.src = src;
      try {
        a.currentTime = Math.max(0, Math.min(at, rec.duration));
      } catch {
        /* not loaded yet: starts from the top */
      }
      a.play().catch(() => {
        /* blocked or missing: the tour carries on silently */
      });
    },
    [timing],
  );
  const stopAudio = useCallback(() => audioRef.current?.pause(), []);
  useEffect(() => () => audioRef.current?.pause(), []);

  // Browser speech, for chapters with no matching recording. While the voice reads, the clock
  // waits for it at the chapter's end. `spoken` is the sentence the voice is on.
  const speaking = useRef(false);
  const [spoken, setSpoken] = useState<number | null>(null);
  useEffect(() => {
    if (!playing || !sound || !canSpeak || timing[cur].audio) return;
    const synth = window.speechSynthesis;
    const { starts } = timing[cur];
    const now = Number.isFinite(tRef.current) ? tRef.current : 0;
    if (now >= timing[cur].duration - 1) return; // chapter already read; let the clock move on
    const from = Math.max(0, starts.findLastIndex((st) => now >= st));
    const sentences = chapters[cur].sentences.slice(from);
    const text = sentences.join(" ");
    const offsets = sentences.map((_, i) => sentences.slice(0, i).join(" ").length + (i ? 1 : 0));
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    const voice = synth.getVoices().find((v) => v.lang === "en-GB") ?? synth.getVoices().find((v) => v.lang.startsWith("en"));
    if (voice) u.voice = voice;
    u.onboundary = (e) => setSpoken(from + Math.max(0, offsets.findLastIndex((o) => e.charIndex >= o)));
    const done = () => { speaking.current = false; setSpoken(null); };
    u.onend = done;
    u.onerror = done;
    try {
      synth.cancel();
      speaking.current = true;
      setSpoken(from);
      synth.speak(u);
    } catch {
      // No voice after all: carry on silently on the reading timer.
      done();
    }
    return () => { speaking.current = false; synth.cancel(); };
  }, [playing, sound, canSpeak, cur, timing, chapters]);

  // The clock: advances t while playing (following the recording where one is playing),
  // and moves on at the end of each chapter.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const end = timing[cur].duration;
      const a = audioRef.current;
      const audioLive = !!(sound && timing[cur].audio && a && !a.paused && !a.ended);
      const next = audioLive ? a!.currentTime : (Number.isFinite(tRef.current) ? tRef.current : 0) + dt;
      if (next < end || speaking.current || audioLive) {
        setTime(Math.min(next, end - 0.001));
        raf = requestAnimationFrame(tick);
      } else if (cur < chapters.length - 1) {
        setTime(0);
        setCur(cur + 1);
        if (sound) playAudio(cur + 1, 0);
      } else {
        setTime(Infinity);
        setPlaying(false);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, cur, timing, chapters.length, setTime, sound, playAudio]);

  // iPhone and iPad Safari only let a page speak if speech starts inside a tap. Browser speech
  // starts a moment later, from an effect, so a silent utterance unlocks it here.
  const unlockSpeech = useCallback(() => {
    if (!sound || !canSpeak) return;
    try {
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    } catch {
      /* no voice: the tour plays silently */
    }
  }, [sound, canSpeak]);

  const go = useCallback(
    (i: number) => {
      const to = Math.max(0, Math.min(chapters.length - 1, i));
      unlockSpeech();
      stopAudio();
      if (sound) playAudio(to, 0);
      setCur(to);
      setTime(0);
      setBegun(true);
      setPlaying(true);
    },
    [chapters.length, setTime, unlockSpeech, stopAudio, playAudio, sound],
  );
  const toggle = () => {
    if (playing) {
      stopAudio();
      return setPlaying(false);
    }
    unlockSpeech();
    if (Number.isFinite(t) && t < timing[cur].duration) {
      if (sound) playAudio(cur, t);
      setBegun(true);
      return setPlaying(true);
    }
    go(cur === chapters.length - 1 && begun ? 0 : cur);
  };
  const toggleSound = () => {
    const on = !sound;
    setSound(on);
    if (!on) stopAudio();
    else if (playing) playAudio(cur, Number.isFinite(tRef.current) ? tRef.current : 0);
  };

  const sceneT = reduced || !Number.isFinite(t) || t >= timing[cur].duration ? Infinity : t;
  const timed = begun
    ? Math.max(0, timing[cur].starts.findLastIndex((s) => (Number.isFinite(t) ? t : Infinity) >= s))
    : 0;
  const sentence = sound && canSpeak && !timing[cur].audio && playing && spoken != null ? spoken : timed;

  return (
    <section className={`vs${playing ? " vs-playing" : ""}`} aria-roledescription="slideshow" aria-label="What a one-bed costs in London">
      <div className="vs-stage">
        <div className="vs-marks">
          {chapters.map((c, i) => {
            const fill = i < cur ? 1 : i > cur ? 0 : !Number.isFinite(t) ? +begun : Math.min(1, t / timing[i].duration);
            return (
              <button key={c.label} type="button" className="vs-mk" aria-label={c.label} aria-current={i === cur ? "step" : undefined} onClick={() => go(i)}>
                <i style={{ width: `${fill * 100}%` }} />
              </button>
            );
          })}
        </div>
        <div className="vs-controls">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
            {playing ? (
              <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="3.5" width="3" height="9" rx=".75" /><rect x="9.5" y="3.5" width="3" height="9" rx=".75" /></svg>
            ) : (
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7.5-4.5z" /></svg>
            )}
          </button>
          <button type="button" onClick={() => go(cur - 1)} aria-label="Back" disabled={cur === 0}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8L10 12.5" /></svg>
          </button>
          <button type="button" onClick={() => go(cur + 1)} aria-label="Next" disabled={cur === chapters.length - 1}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8L6 12.5" /></svg>
          </button>
          {canSound && (
            <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? "Narration on" : "Narration off"}>
              {sound ? (
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 5.5h1.6L8.5 2.7v10.6L5.1 10.5H3.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM10.6 6.5a2.5 2.5 0 0 1 0 3M12.9 5a5 5 0 0 1 0 6" /></svg>
              ) : (
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 5.5h1.6L8.5 2.7v10.6L5.1 10.5H3.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM10.5 6l3.5 4M14 6l-3.5 4" /></svg>
              )}
            </button>
          )}
          <button type="button" className="vs-cc" aria-pressed={captions} aria-label="Captions" onClick={() => setCaptions(!captions)}>CC</button>
        </div>

        {chapters.map((c, i) => {
          const on = i === cur;
          const cue = timing[i].cue;
          return (
            <article key={c.label} className={`vs-ch${on ? " vs-on" : ""}`} aria-hidden={!on} inert={!on}>
              <p className="vs-label">{c.label}</p>
              <h2>{c.headline}</h2>
              <p className={`vs-cap${captions ? "" : " vs-hush"}`} aria-live={on ? "polite" : "off"}>
                {c.sentences.map((s, j) => (
                  <span key={j} className={`vs-s${on && j === sentence ? " vs-on" : ""}`}>{s}</span>
                ))}
              </p>
              <div className="vs-draw">{c.scene(on ? sceneT : Infinity, cue)}</div>
              <p className="vs-src">
                {c.source}
                {i === 0 && <> Runs about {runtime} seconds.</>}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** True where the browser can read text aloud (the Web Speech API); false while rendering on the server. */
const noSubscribe = () => () => {};
function useCanSpeak() {
  return useSyncExternalStore(noSubscribe, () => "speechSynthesis" in window, () => false);
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

/* ---------------- The chapters ---------------- */

function useChapters(d: ShortData & { map: MapShapes }): Chapter[] {
  return useMemo(() => {
    const captions = chapterSentences(d);
    const src = `ONS, private rental market in London, ${d.period}.`;
    const top5 = d.boroughs.slice(0, 5);
    const bottom5 = d.boroughs.slice(-5).reverse();
    const max = d.boroughs[0].median;
    return [
      {
        label: "London rents",
        headline: "What a one-bed costs in London",
        sentences: captions[0],
        source: src,
        scene: () => (
          <div className="vs-big">
            <span className="vs-big-n">{money(d.londonMedian)}</span>
            <span className="vs-big-sub">median monthly rent for a one-bed across London, from {count(d.londonCount)} recorded rents</span>
          </div>
        ),
      },
      {
        label: "Across the city",
        headline: "Rents run highest in central and west London",
        sentences: captions[1],
        source: "Median monthly rent, one-bedroom homes, by borough. " + src,
        scene: (t, cue) => <ShortMap d={d} t={t} cue={cue} />,
      },
      {
        label: "The top",
        headline: `${d.topNames} is the priciest place to rent a one-bed`,
        sentences: captions[2],
        source: `Five most expensive boroughs, median monthly rent. The City of London figure rests on about ${count(d.cityCount)} rents.`,
        scene: (t, cue) => (
          <ShortBars
            t={t} start={cue("Kensington")} max={max} london={d.londonMedian}
            rows={top5.map((b) => ({ label: b.name, value: b.median, accent: b.name === "Kensington and Chelsea" || b.name === "Westminster", b }))}
          />
        ),
      },
      {
        label: "The bottom",
        headline: "Outer boroughs are where a one-bed costs least",
        sentences: captions[3],
        source: "Five cheapest boroughs, median monthly rent, on the same scale as the priciest.",
        scene: (t, cue) => (
          <ShortBars
            t={t} start={cue("other")} max={max} london={d.londonMedian}
            rows={bottom5.map((b) => ({ label: b.name, value: b.median, accent: b.median === d.bottomMedian, b }))}
          />
        ),
      },
      {
        label: "The gap",
        headline: <>The top borough costs {d.ratio.toFixed(1)}× the cheapest</>,
        sentences: captions[4],
        source: "Priciest and cheapest borough medians, monthly rent for a one-bed. " + src,
        scene: (t, cue) => (
          <ShortBars
            t={t} start={cue("priciest")} max={max} london={d.londonMedian}
            rows={[
              { label: d.topNames, value: d.topMedian, accent: true },
              { label: d.bottomNames, value: d.bottomMedian, accent: true },
            ]}
            bracket={{ from: d.bottomMedian, to: d.topMedian, label: `${money(d.spread)} a month`, opacity: moved(t, cue("gap"), 0.5) }}
          />
        ),
      },
      {
        label: "Every borough",
        headline: `${d.aboveLondon} of ${d.boroughCount} boroughs sit above the London median`,
        sentences: captions[5],
        source: "Every borough's median monthly rent for a one-bed, priciest first.",
        scene: (t, cue) => <ShortColumns d={d} t={t} start={cue("column")} refAt={cue("highlighted")} />,
      },
    ];
  }, [d]);
}

function ShortMap({ d, t, cue }: { d: ShortData & { map: MapShapes }; t: number; cue: (w: string) => number }) {
  const { hostRef, show, hide, node } = useTooltip();
  const byName = new Map(d.boroughs.map((b) => [b.name, b]));
  const meds = d.boroughs.map((b) => b.median);
  const lo = Math.min(...meds), hi = Math.max(...meds);
  const start = cue("coloured");
  return (
    <div className="vs-fill vs-mapbox" ref={hostRef}>
      <svg viewBox={`0 0 ${d.map.width} ${d.map.height}`} preserveAspectRatio="xMidYMid meet" role="img"
        aria-label={`Map of London boroughs shaded by median one-bedroom rent, from ${money(lo)} to ${money(hi)} a month.`}>
        {d.map.shapes.map((s) => {
          const b = byName.get(s.name);
          const target = b ? 0.12 + ((b.median - lo) / (hi - lo || 1)) * 0.88 : 0.3;
          const p = moved(t, start + (s.cx / d.map.width) * 0.9, 0.5);
          return (
            <path key={s.name} d={s.d} className="vs-boro"
              style={{ fill: b ? "var(--accent)" : "var(--mark-muted)", fillOpacity: target * p }}
              onPointerMove={(e) => b && show(e, { title: b.name, lines: [`Median ${money(b.median)} a month`, vsLondon(b.vsLondonPct), `${count(b.count)} rents recorded`] })}
              onPointerLeave={hide} />
          );
        })}
      </svg>
      <div className="legend" style={{ opacity: moved(t, cue("stronger"), 0.4) }} aria-hidden="true">
        <span>{money(lo)}</span><i /><span>{money(hi)}</span>
      </div>
      {node}
    </div>
  );
}

interface ShortBarRow { label: string; value: number; accent: boolean; b?: ShortBorough }

function ShortBars({ rows, t, start, max, london, bracket }: {
  rows: ShortBarRow[]; t: number; start: number; max: number; london: number;
  bracket?: { from: number; to: number; label: string; opacity: number };
}) {
  const { hostRef, show, hide, node } = useTooltip();
  const pct = (v: number) => `${(v / max) * 100}%`;
  const refOpacity = moved(t, start, 0.4);
  return (
    <div className="vs-fill" ref={hostRef}>
      <div className="vs-bars">
        <span />
        <div className="vs-refwrap"><span className="vs-reflbl" style={{ left: pct(london), opacity: refOpacity }}>London {money(london)}</span></div>
        <span />
        {rows.map((r, j) => {
          const at = start + j * 0.15;
          const tip = r.b
            ? { title: r.b.name, lines: [`Median ${money(r.b.median)} a month`, vsLondon(r.b.vsLondonPct), `${count(r.b.count)} rents recorded`] }
            : { title: r.label, lines: [`Median ${money(r.value)} a month`] };
          return (
            <div key={r.label} style={{ display: "contents" }} onPointerMove={(e) => show(e, tip)} onPointerLeave={hide}>
              <span className="vs-rl">{r.label}</span>
              <div className="vs-track">
                <div className={`vs-bar${r.accent ? "" : " is-muted"}`} style={{ width: `${(r.value / max) * 100 * moved(t, at)}%` }} />
                <i className="vs-ref" style={{ left: pct(london), opacity: refOpacity }} />
              </div>
              <span className="vs-val" style={{ opacity: moved(t, at + 0.45, 0.3) }}>{money(r.value)}</span>
            </div>
          );
        })}
        {bracket && (
          <>
            <span />
            <div className="vs-brwrap" style={{ opacity: bracket.opacity }}>
              <div className="vs-bracket" style={{ left: pct(bracket.from), width: `${((bracket.to - bracket.from) / max) * 100}%` }} />
              <span className="vs-brlbl" style={{ left: pct((bracket.from + bracket.to) / 2) }}>{bracket.label}</span>
            </div>
            <span />
          </>
        )}
      </div>
      {node}
    </div>
  );
}

function ShortColumns({ d, t, start, refAt }: { d: ShortData; t: number; start: number; refAt: number }) {
  const { hostRef, show, hide, node } = useTooltip();
  const top = Math.ceil(d.boroughs[0].median / 500) * 500;
  return (
    <div className="vs-fill" ref={hostRef}>
      <div className="vs-plot">
        {[1000, 2000, 3000].filter((v) => v <= top).map((v) => (
          <div key={v} className="vs-grid" style={{ bottom: `${(v / top) * 100}%` }}><span>{money(v)}</span></div>
        ))}
        <div className="vs-cols" role="img"
          aria-label={`Columns for all ${d.boroughCount} boroughs from ${d.topNames} at ${money(d.topMedian)} down to ${money(d.bottomMedian)}, with the ${d.aboveLondon} above the London median highlighted.`}>
          {d.boroughs.map((b, j) => (
            <div key={b.name}
              className={`vs-col${b.median > d.londonMedian ? "" : " is-muted"}`}
              style={{ height: `${(b.median / top) * 100 * moved(t, start + j * 0.04, 0.5)}%` }}
              onPointerMove={(e) => show(e, { title: b.name, lines: [`Median ${money(b.median)} a month`, vsLondon(b.vsLondonPct)] })}
              onPointerLeave={hide} />
          ))}
        </div>
        <div className="vs-hline" style={{ bottom: `${(d.londonMedian / top) * 100}%`, opacity: moved(t, refAt, 0.4) }}>
          <span>London {money(d.londonMedian)}</span>
        </div>
      </div>
      {node}
    </div>
  );
}

"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  X,
  Volume2,
  VolumeX,
  Repeat,
  Repeat1,
  ListMusic,
} from "lucide-react";

const tracks = [
  { name: "Violet Hour", file: "violet-hour", seconds: 104.88, hue: "0deg" },
  { name: "Last Metro", file: "last-metro", seconds: 115.46, hue: "110deg" },
  { name: "Moonlit", file: "moonlit", seconds: 116.76, hue: "-72deg" },
];
function fmt(t: number) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
function Cover({ index }: { index: number }) {
  return (
    <span
      className={"sleeve art-" + index}
      aria-hidden="true"
      style={{ "--tint": tracks[index].hue } as CSSProperties}
    >
      <span className="sky" />
      <span className="orb" />
      <span className="hills" />
      <span className="water" />
      <span className="shore" />
    </span>
  );
}
function Meter({ playing }: { playing: boolean }) {
  return (
    <span aria-hidden="true" className={"meter" + (playing ? " counting" : "")}>
      {[0.48, 0.82, 0.39, 1, 0.68].map((v, i) => (
        <i
          key={i}
          style={{
            height: v * 100 + "%",
            animationDelay: -i * 0.22 + "s",
            animationDuration: 0.53 + i * 0.129 + "s",
          }}
        />
      ))}
    </span>
  );
}
export default function Music({ watching }: { watching: boolean }) {
  const media = useRef<HTMLAudioElement>(null),
    sheet = useRef<HTMLDialogElement>(null),
    mini = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [busy, setBusy] = useState(false),
    [repeat, setRepeat] = useState(false),
    [problem, setProblem] = useState(""),
    [elapsed, setElapsed] = useState(0),
    [volume, setVolume] = useState(0.52),
    [muted, setMuted] = useState(false),
    [queue, setQueue] = useState(false),
    [canMix, setMix] = useState(true);
  const track = tracks[index],
    duration = track.seconds;
  const request = useRef(0);
  useEffect(() => {
    const audio = media.current;
    if (!audio.getAttribute("src"))
      audio.src = "/music/" + tracks[0].file + ".mp3";
    let gain = 0.52;
    try {
      const s = localStorage.getItem("ashen-music-volume");
      if (s !== null && Number(s) > 0 && Number(s) <= 1) gain = Number(s);
    } catch {}
    try {
      audio.volume = 0.52;
      setMix(Math.abs(audio.volume - 0.52) < 0.01);
      audio.volume = gain;
      setVolume(gain);
    } catch {
      setMix(false);
    }
  }, []);
  useEffect(() => {
    if (watching) {
      request.current++;
      media.current?.pause();
      setBusy(false);
      setPlaying(false);
    }
  }, [watching]);
  function start() {
    const a = media.current;
    const seq = ++request.current;
    setProblem("");
    setBusy(true);
    if (!a.getAttribute("src")) a.src = "/music/" + track.file + ".mp3";
    if (a.error) a.load();
    a.play().catch((err) => {
      if (seq !== request.current) return;
      setBusy(false);
      setPlaying(false);
      if (err.name !== "AbortError") setProblem("Tap Play to retry");
    });
  }
  function toggle() {
    const a = media.current;
    if (!a.paused || busy) {
      request.current++;
      a.pause();
      setBusy(false);
      setPlaying(false);
    } else start();
  }
  // Keep a single media element, switching its source inside the original user gesture.
  function select(next: number, resume = playing || busy) {
    const id = (next + tracks.length) % tracks.length;
    const a = media.current;
    request.current++;
    a.pause();
    setElapsed(0);
    setPlaying(false);
    setBusy(false);
    setProblem("");
    setIndex(id);
    a.src = "/music/" + tracks[id].file + ".mp3";
    if (resume) start();
  }
  function changeVolume(value: number) {
    const a = media.current;
    a.volume = value;
    setVolume(value);
    setMuted(value === 0);
    a.muted = value === 0;
    if (value > 0)
      try {
        localStorage.setItem("ashen-music-volume", String(value));
      } catch {}
  }
  function mute() {
    const a = media.current;
    if (muted && volume === 0) {
      changeVolume(0.52);
      return;
    }
    a.muted = !muted;
    setMuted(a.muted);
  }
  function expand() {
    sheet.current.showModal();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sheet.current.animate?.([{ opacity: 0 }, { opacity: 1 }], {
        duration: 130,
      });
      return;
    }
    sheet.current.animate?.(
      [
        { opacity: 0, transform: "translateY(-36px) scale(.86)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 365, easing: "cubic-bezier(.17,.85,.26,1.08)" },
    );
  }
  function playerButton(className: string) {
    const StopOrGo = playing || busy ? Pause : Play;
    return (
      <button
        className={className}
        aria-label={(playing || busy ? "Pause " : "Play ") + track.name}
        onClick={toggle}
        type="button"
      >
        <StopOrGo fill="currentColor" strokeWidth={1.4} />
      </button>
    );
  }
  const previous = (
    <button aria-label="Previous track" onClick={() => select(index - 1)}>
      <SkipBack fill="currentColor" />
    </button>
  );
  const next = (
    <button
      className="skip-forward"
      aria-label="Next track"
      onClick={() => select(index + 1)}
    >
      <SkipForward fill="currentColor" />
    </button>
  );
  return (
    <div className="music-player">
      <audio
        ref={media}
        preload="none"
        onPlaying={() => {
          if (!media.current.paused) {
            setPlaying(true);
            setBusy(false);
            setProblem("");
          }
        }}
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
        onPause={(e) => {
          if (e.currentTarget.paused) {
            setPlaying(false);
            setBusy(false);
          }
        }}
        onEnded={() => select(repeat ? index : index + 1, true)}
        onError={(e) => {
          if (e.currentTarget.error) {
            setPlaying(false);
            setBusy(false);
            setProblem("Tap Play to retry");
          }
        }}
      />
      <div className="mini-deck glass" role="group" aria-label="Music player">
        <button
          ref={mini}
          className="open-deck"
          aria-haspopup="dialog"
          onClick={expand}
          aria-label={"Open music player, " + track.name}
          title="Open music player"
        >
          <Cover index={index} />
          <span className="mini-title">{problem || track.name}</span>
          <Meter playing={playing} />
        </button>
        {playerButton("mini-play")}
        {next}
      </div>
      <dialog
        ref={sheet}
        className="music-sheet glass"
        aria-labelledby="mix-title"
        onClose={() => mini.current?.focus({ preventScroll: true })}
        onClick={(e) => {
          if (e.target !== sheet.current) return;
          const r = sheet.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientY < r.top ||
            e.clientX > r.right ||
            e.clientY > r.bottom
          )
            sheet.current.close();
        }}
      >
        <div className="deck-head">
          <button
            aria-pressed={queue}
            aria-label={queue ? "Show artwork" : "Show playlist"}
            onClick={() => setQueue(!queue)}
          >
            <ListMusic />
          </button>
          <span id="mix-title">After Hours</span>
          <button
            aria-label="Close player"
            onClick={() => sheet.current.close()}
          >
            <X />
          </button>
        </div>
        {queue ? (
          <div className="queue">
            {tracks.map((t, id) => (
              <button
                className="song"
                key={t.file}
                aria-pressed={id === index}
                onClick={() => {
                  if (id !== index) select(id);
                  setQueue(false);
                }}
              >
                <Cover index={id} />
                <span>{t.name}</span>
                {id === index && <Meter playing={playing} />}
                <small>{fmt(t.seconds)}</small>
              </button>
            ))}
          </div>
        ) : (
          <div className={"vinyl" + (playing ? " spinning" : "")} key={index}>
            <Cover index={index} />
          </div>
        )}
        <div className="song-meta">
          <div aria-live="polite">
            <strong>{track.name}</strong>
            <small>{problem || (busy ? "Loading…" : "ASHEN OS")}</small>
          </div>
          <Meter playing={playing} />
        </div>
        <input
          className="scrub"
          type="range"
          aria-label="Seek"
          min="0"
          max={duration}
          value={Math.min(elapsed, duration)}
          step=".1"
          aria-valuetext={fmt(elapsed) + " of " + fmt(duration)}
          style={
            {
              "--played": Math.min(100, (100 * elapsed) / duration) + "%",
            } as CSSProperties
          }
          onChange={(e) => {
            const pos = Number(e.currentTarget.value);
            media.current.currentTime = pos;
            setElapsed(pos);
          }}
        />
        <div className="times">
          <span>{fmt(elapsed)}</span>
          <span>−{fmt(Math.max(0, duration - elapsed))}</span>
        </div>
        <div className="transport">
          {previous}
          {playerButton("main-play")}
          {next}
        </div>
        <div className="listening">
          <button
            aria-label={muted ? "Unmute music" : "Mute music"}
            aria-pressed={muted}
            onClick={mute}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          {canMix ? (
            <input
              className="scrub"
              type="range"
              aria-label="Music volume"
              min="0"
              max="1"
              step=".01"
              value={muted ? 0 : volume}
              style={
                {
                  "--played": (muted ? 0 : volume * 100) + "%",
                } as CSSProperties
              }
              onChange={(e) => changeVolume(+e.currentTarget.value)}
            />
          ) : (
            <span>Device volume</span>
          )}
          <button
            aria-label="Repeat track"
            aria-pressed={repeat}
            onClick={() => setRepeat(!repeat)}
          >
            {repeat ? <Repeat1 /> : <Repeat />}
          </button>
        </div>
      </dialog>
    </div>
  );
}

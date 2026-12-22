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

import { fmt, playlist, playlistEvent, type Track } from "@/lib/music";
import Cover from "./Cover";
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
  const [tracks, setTracks] = useState<Track[]>([]);
  useEffect(() => {
    let stopped = false,
      request = 0;
    const refresh = async () => {
      if (document.hidden) return;
      const seq = ++request;
      try {
        const songs = await playlist();
        if (!stopped && seq === request) setTracks(songs);
      } catch {
        /* Keep the last good queue on transient network failures. */
      }
    };
    const changed = (e: StorageEvent) => {
      if (e.key === playlistEvent) refresh();
    };
    const interval = window.setInterval(refresh, 45000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("storage", changed);
    refresh();
    return () => {
      stopped = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("storage", changed);
    };
  }, []);
  return tracks.length ? (
    <Deck tracks={tracks} watching={watching} />
  ) : (
    <div className="music-player" />
  );
}
function Deck({ tracks, watching }: { tracks: Track[]; watching: boolean }) {
  const media = useRef<HTMLAudioElement>(null),
    sheet = useRef<HTMLDialogElement>(null),
    mini = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<string | null>(null),
    [playing, setPlaying] = useState(false),
    [busy, setBusy] = useState(false),
    [repeat, setRepeat] = useState(false),
    [problem, setProblem] = useState(""),
    [elapsed, setElapsed] = useState(0),
    [volume, setVolume] = useState(0.52),
    [muted, setMuted] = useState(false),
    [queue, setQueue] = useState(false),
    [canMix, setMix] = useState(true);
  const index = Math.max(
    0,
    tracks.findIndex((t) => t.id === selected),
  );
  const track = tracks[index],
    duration = track.seconds;
  const request = useRef(0);
  const loaded = useRef<string | null>(null);
  // Reordering and URL renewals never interrupt the current song.
  useEffect(() => {
    const audio = media.current;
    if (loaded.current !== track.id) {
      request.current++;
      audio.pause();
      audio.src = track.src;
      loaded.current = track.id;
      setElapsed(0);
      setProblem("");
      setBusy(false);
      setPlaying(false);
      setSelected(null);
    } else if (
      audio.paused &&
      !busy &&
      audio.getAttribute("src") !== track.src
    ) {
      const time = audio.currentTime;
      audio.src = track.src;
      if (time) audio.currentTime = time;
    }
  }, [track.id, track.src, busy, playing]);
  useEffect(() => {
    const audio = media.current;
    // Removing every published track also stops detached audio.
    const cleanup = () => {
      request.current++;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      loaded.current = null;
    };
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
    return cleanup;
  }, []);
  useEffect(() => {
    if (watching) {
      request.current++;
      media.current?.pause();
      setBusy(false);
      setPlaying(false);
    }
  }, [watching]);
  function start(song = track) {
    const a = media.current;
    const seq = ++request.current;
    setProblem("");
    setBusy(true);
    setSelected(song.id);
    if (a.getAttribute("src") !== song.src) a.src = song.src;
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
    setSelected(tracks[id].id);
    loaded.current = tracks[id].id;
    a.src = tracks[id].src;
    if (resume) start(tracks[id]);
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
        aria-label={(playing || busy ? "Pause " : "Play ") + track.title}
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
          aria-label={"Open music player, " + track.title}
          title="Open music player"
        >
          <Cover track={track} />
          <span className="mini-title">{problem || track.title}</span>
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
                key={t.id}
                aria-pressed={id === index}
                onClick={() => {
                  if (id !== index) select(id);
                  setQueue(false);
                }}
              >
                <Cover track={t} />
                <span className="queue-title" title={t.title}>
                  {t.title}
                </span>
                {id === index && <Meter playing={playing} />}
                <small>{fmt(t.seconds)}</small>
              </button>
            ))}
          </div>
        ) : (
          <div
            className={"vinyl" + (playing ? " spinning" : "")}
            key={track.id}
          >
            <Cover track={track} />
          </div>
        )}
        <div className="song-meta">
          <div aria-live="polite">
            <strong title={track.title}>{track.title}</strong>
            <small>{problem || (busy ? "Loading…" : track.artist)}</small>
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

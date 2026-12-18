"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  Upload,
  ImagePlus,
  X,
  Music2,
} from "lucide-react";
import { fmt, playlist, playlistEvent, type Track } from "@/lib/music";
import {
  coverTypes,
  saveSong,
  deleteSong,
  moveSong,
  visibility,
  type SongDraft,
} from "@/lib/manageMusic";
import Cover from "./Cover";

function usePreview(file: File | null) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!file) {
      setSrc("");
      return;
    }
    const src = URL.createObjectURL(file);
    setSrc(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return file ? src : "";
}

type Operation = (job: () => Promise<string>, message: string) => Promise<void>;

function Editor({
  track,
  order,
  run,
  close,
  busy,
  status,
}: {
  track?: Track;
  order: number;
  run: Operation;
  close: () => void;
  busy: boolean;
  status: (s: string) => void;
}) {
  const [draft, setDraft] = useState<SongDraft>({
    title: track?.title || "",
    artist: track?.artist || "",
    mp3: null,
    cover: null,
    clearCover: false,
    seconds: track?.seconds || 0,
  });
  const [problem, setProblem] = useState("");
  const [removing, setRemoving] = useState(false);
  const [coverReady, setCoverReady] = useState(true);
  const mp3 = usePreview(draft.mp3),
    art = usePreview(draft.cover);
  const src = track?.src || mp3;
  const cover = art || (draft.clearCover ? "" : track?.cover || "");
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);
  function pickAudio(file: File) {
    if (!file) return;
    if (
      !/\.mp3$/i.test(file.name) ||
      !file.size ||
      file.size > 25 * 1024 ** 2
    ) {
      setDraft((d) => ({ ...d, mp3: null, seconds: 0 }));
      setProblem("Choose an MP3 up to 25 MB.");
      return;
    }
    setProblem("");
    setDraft((d) => ({
      ...d,
      mp3: file,
      seconds: 0,
      title:
        !d.title || d.title === d.mp3?.name.slice(0, -4).slice(0, 100)
          ? file.name.slice(0, -4).slice(0, 100)
          : d.title,
    }));
  }
  function pickCover(file: File) {
    if (!file) return;
    if (
      !Object.hasOwn(coverTypes, file.type) ||
      !file.size ||
      file.size > 5 * 1024 ** 2
    ) {
      setDraft((d) => ({ ...d, cover: null, clearCover: false }));
      setCoverReady(true);
      setProblem("Choose a JPG, PNG or WebP image up to 5 MB.");
      return;
    }
    setProblem("");
    setCoverReady(false);
    setDraft((d) => ({ ...d, cover: file, clearCover: false }));
  }
  function clearArt() {
    setCoverReady(true);
    setDraft((d) => ({ ...d, cover: null, clearCover: true }));
  }
  const valid = !!draft.title.trim() && !!draft.seconds && coverReady;
  function submit(pub: boolean) {
    return run(
      () => saveSong(track, draft, pub, order, status),
      pub ? "Track published." : track ? "Changes saved." : "Draft saved.",
    );
  }
  return (
    <div className="track-edit" ref={panel}>
      <div className="track-heading">
        <strong>{track ? "Edit & preview" : "New track"}</strong>
        <button
          className="track-tool"
          aria-label="Cancel editing"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <fieldset disabled={busy}>
        {!track && (
          <label className="track-picker mp3-pick">
            <input
              type="file"
              accept=".mp3,audio/mpeg"
              aria-label="Choose MP3"
              onChange={(e) => {
                pickAudio(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Upload size={18} />
            <span>
              {draft.mp3?.name || "Choose MP3"} <small>Up to 25 MB</small>
            </span>
          </label>
        )}
        <div className="form-row">
          <label>
            Song title
            <input
              maxLength={100}
              value={draft.title}
              placeholder="Track name"
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            Artist
            <input
              maxLength={80}
              value={draft.artist}
              placeholder="ASHEN OS"
              onChange={(e) => setDraft({ ...draft, artist: e.target.value })}
            />
          </label>
        </div>
        <div className="cover-edit">
          {art ? (
            <img
              className="sleeve"
              alt="Cover preview"
              src={art}
              onLoad={() => setCoverReady(true)}
              onError={() => {
                setCoverReady(true);
                setDraft((d) => ({ ...d, cover: null, clearCover: false }));
                setProblem("This cover couldn’t be opened.");
              }}
            />
          ) : (
            <Cover track={{ audio_path: track?.audio_path || "", cover }} />
          )}
          <div>
            <label className="track-picker">
              <ImagePlus size={17} />
              {cover ? "Change cover" : "Add cover"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Select cover image"
                onChange={(e) => {
                  pickCover(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <small>Optional · Square JPG, PNG or WebP up to 5 MB</small>
          </div>
          {cover && (
            <button
              className="track-tool"
              title="Remove cover"
              aria-label="Remove cover"
              onClick={() => {
                clearArt();
                setProblem("");
              }}
            >
              <X />
            </button>
          )}
        </div>
        {src && (
          <audio
            aria-label="Preview track"
            key={src}
            src={src}
            controls
            preload="metadata"
            onLoadedMetadata={(e) => {
              if (track) return;
              const seconds = e.currentTarget.duration;
              if (Number.isFinite(seconds) && seconds > 0)
                setDraft((d) => ({ ...d, seconds }));
              else
                setProblem("Can’t read the duration. Choose a different MP3.");
            }}
            onError={() => {
              setProblem(
                track
                  ? "Preview unavailable. Refresh and try again."
                  : "This MP3 couldn’t be played. Try another file.",
              );
              if (!track) setDraft((d) => ({ ...d, seconds: 0 }));
            }}
          />
        )}
        {problem && <p role="alert">{problem}</p>}
        {removing ? (
          <div className="remove-track">
            <p>
              {track.audio_path.startsWith("/music/")
                ? "Remove this built-in track from the playlist? The original MP3 stays in the site files."
                : "Delete this song and its uploaded files? This can’t be undone."}
            </p>
            <div className="track-buttons">
              <button className="action" onClick={() => setRemoving(false)}>
                Cancel
              </button>
              <button
                className="action remove"
                onClick={() => run(() => deleteSong(track), "Track removed.")}
              >
                Confirm removal
              </button>
            </div>
          </div>
        ) : (
          <div className="track-buttons">
            <button
              className="action primary-track"
              disabled={!valid}
              onClick={() => submit(true)}
            >
              {track?.published ? "Save changes" : "Publish track"}
            </button>
            {!track?.published && (
              <button
                className="action"
                disabled={!valid}
                onClick={() => submit(false)}
              >
                Save draft
              </button>
            )}
            {track && (
              <button
                className="track-tool remove"
                title="Remove track"
                aria-label="Remove track"
                onClick={() => setRemoving(true)}
              >
                <Trash2 />
              </button>
            )}
          </div>
        )}
      </fieldset>
    </div>
  );
}
export default function MusicManager() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [edit, setEdit] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const current = tracks.find((t) => t.id === edit);
  async function load() {
    setBusy(true);
    try {
      setTracks(await playlist(true));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function run(job: () => Promise<string>, message: string) {
    if (busy) return;
    setBusy(true);
    setFeedback("Saving…");
    try {
      const warning = await job();
      try {
        localStorage.setItem(playlistEvent, String(Date.now()));
      } catch {}
      setEdit(null);
      setFeedback([message, warning].filter(Boolean).join(" "));
      await load();
    } catch (e) {
      setFeedback(e.message || "Couldn’t save the playlist. Try again.");
      setBusy(false);
    }
  }
  const locked = busy || !!edit || failed;
  const published = tracks.filter((t) => t.published).length;
  return (
    <section
      className="form-card manager"
      aria-labelledby="music-manager-title"
    >
      <div className="track-heading">
        <div>
          <h2 id="music-manager-title">Music Manager</h2>
          <small>
            After Hours · {published} published{" "}
            {tracks.length > published &&
              " · " + (tracks.length - published) + " hidden"}
          </small>
        </div>
        <button
          className="action primary-track"
          disabled={locked}
          onClick={() => {
            setFeedback("");
            setEdit("new");
          }}
        >
          <Plus />
          Add track
        </button>
      </div>
      {failed && (
        <p role="alert">
          Couldn’t load your music.{" "}
          <button onClick={load} disabled={busy}>
            Retry
          </button>
        </p>
      )}
      {edit && (
        <Editor
          track={current}
          order={(tracks.at(-1)?.sort_order ?? -1) + 1}
          run={run}
          busy={busy}
          status={setFeedback}
          close={() => {
            setEdit(null);
            setFeedback("");
          }}
        />
      )}
      <p className="track-note" role="status">
        {feedback || (busy ? "Loading playlist…" : "")}
      </p>
      {!busy && !failed && !published && (
        <p className="empty-playlist">
          <Music2 size={17} />
          The player will appear once you publish a track.
        </p>
      )}
      <ol className="track-list" aria-label="After Hours playlist">
        {tracks.map((t, i) => (
          <li key={t.id}>
            <button
              className="track-id"
              disabled={locked}
              title="Edit & preview"
              aria-label={"Preview " + t.title}
              onClick={() => {
                setFeedback("");
                setEdit(t.id);
              }}
            >
              <Cover track={t} />
              <span>
                <strong>{t.title}</strong>
                <small>
                  {!t.published && <b>Hidden · </b>}
                  {t.artist} · {fmt(t.seconds)}
                </small>
              </span>
            </button>
            <div className="track-tools">
              <button
                className="track-tool"
                disabled={locked || i === 0}
                title="Move up"
                aria-label={"Move " + t.title + " up"}
                onClick={() =>
                  run(() => moveSong(tracks, i, -1), "Order saved.")
                }
              >
                <ArrowUp />
              </button>
              <button
                className="track-tool"
                disabled={locked || i === tracks.length - 1}
                title="Move down"
                aria-label={"Move " + t.title + " down"}
                onClick={() =>
                  run(() => moveSong(tracks, i, 1), "Order saved.")
                }
              >
                <ArrowDown />
              </button>
              <button
                className="track-tool"
                disabled={locked}
                title={t.published ? "Hide" : "Publish"}
                aria-label={(t.published ? "Hide " : "Publish ") + t.title}
                onClick={() =>
                  run(
                    () => visibility(t),
                    t.published ? "Track hidden." : "Track published.",
                  )
                }
              >
                {t.published ? <Eye /> : <EyeOff />}
              </button>
              <button
                className="track-tool"
                disabled={locked}
                title="Edit & preview"
                aria-label={"Edit " + t.title}
                onClick={() => {
                  setEdit(t.id);
                  setFeedback("");
                }}
              >
                <Pencil />
              </button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

import { useEffect, useState } from "react";
import { pin } from "@/lib/featured";
import { SiYoutube } from "react-icons/si";
type Selection = { featuredUrl: string; featuredTitle: string };
export default function VideoEditor({
  value,
  save,
}: {
  value: Selection;
  save: (choice: Selection) => Promise<boolean>;
}) {
  const [url, setUrl] = useState(value.featuredUrl);
  const [title, setTitle] = useState(value.featuredTitle);
  const [auto, setAuto] = useState("");
  const [pending, setPending] = useState(false);
  const [info, setInfo] = useState("");
  const [saving, setSaving] = useState(false);
  const video = pin(url, title || auto);
  const valid = !url.trim() || !!video;
  useEffect(() => {
    setAuto("");
    if (!video) {
      setPending(false);
      return;
    }
    setPending(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          "https://www.youtube.com/oembed?url=" +
            encodeURIComponent(video.url) +
            "&format=json",
          { signal: controller.signal },
        );
        if (response.ok) {
          const meta = await response.json();
          if (!controller.signal.aborted && typeof meta.title === "string")
            setAuto(meta.title);
        }
      } catch {
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }, 300);
    controller.signal.addEventListener("abort", () => setPending(false));
    return () => {
      clearTimeout(timer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [video?.id, url]);
  return (
    <section className="form-card pin-editor">
      <h2>Featured video</h2>
      <p>
        Pin a YouTube video to the first card. Live links appear separately
        under the clock.
      </p>
      <label>
        YouTube link
        <input
          placeholder="https://youtu.be/…"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setTitle("");
            setAuto("");
            setInfo("");
          }}
        />
      </label>
      {!valid && (
        <p role="alert">Enter a YouTube video, Short, or replay link.</p>
      )}
      {video && (
        <>
          <label>
            Display title <span>(optional)</span>
            <input
              maxLength={140}
              value={title}
              placeholder={
                auto || (pending ? "Looking up title…" : "Watch on YouTube")
              }
              onChange={(e) => {
                setTitle(e.target.value);
                setInfo("");
              }}
            />
          </label>
          <a
            className="pin-preview"
            href={video.url}
            target="_blank"
            rel="noreferrer"
          >
            <img
              key={video.id}
              src={video.thumbnail}
              alt=""
              onError={(e) => (e.currentTarget.hidden = true)}
            />
            <span>
              <small>
                <SiYoutube /> Featured video
              </small>
              <strong>{video.title}</strong>
            </span>
          </a>
        </>
      )}
      <div className="pin-options">
        <button
          type="button"
          disabled={saving || !valid || !!(pending && video && !title.trim())}
          className="action"
          onClick={async () => {
            setSaving(true);
            try {
              const choice = {
                featuredUrl: video?.url || "",
                featuredTitle: video
                  ? (title.trim() || auto).slice(0, 140)
                  : "",
              };
              if (await save(choice))
                setInfo(
                  video ? "Featured video saved." : "Featured video hidden.",
                );
              else setInfo("Couldn't save the video. Try again.");
            } catch {
              setInfo("Couldn’t save. Check your connection and try again.");
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving
            ? "Saving…"
            : video || !valid
              ? "Save featured video"
              : "Hide video card"}
        </button>
        {url && (
          <button
            type="button"
            onClick={() => {
              setUrl("");
              setTitle("");
              setInfo("");
            }}
          >
            Clear
          </button>
        )}
        <span role="status">{info}</span>
      </div>
    </section>
  );
}

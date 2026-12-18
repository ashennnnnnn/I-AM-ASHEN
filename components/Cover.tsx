import type { CSSProperties } from "react";

export default function Cover({
  track,
}: {
  track: { audio_path: string; cover: string };
}) {
  if (track.cover)
    return (
      <img className="sleeve" alt="" src={track.cover} draggable={false} />
    );
  const index =
    track.audio_path === "/music/last-metro.mp3"
      ? 1
      : track.audio_path === "/music/moonlit.mp3"
        ? 2
        : 0;
  const tint = track.audio_path.startsWith("audio/")
    ? (parseInt(track.audio_path.slice(6, 10), 16) % 360) + "deg"
    : ["0deg", "110deg", "-72deg"][index];
  return (
    <span
      className={"sleeve art-" + index}
      aria-hidden="true"
      style={{ "--tint": tint } as CSSProperties}
    >
      <span className="sky" />
      <span className="orb" />
      <span className="hills" />
      <span className="water" />
      <span className="shore" />
    </span>
  );
}

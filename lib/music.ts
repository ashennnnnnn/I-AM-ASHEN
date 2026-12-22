import { supabase } from "./supabase";

export type TrackRow = {
  id: string;
  title: string;
  artist: string;
  audio_path: string;
  cover_path: string | null;
  seconds: number;
  sort_order: number;
  published: boolean;
};
export type Track = TrackRow & { src: string; cover: string };
export const bucket = "os-music";
export const playlistEvent = "ashen-playlist-update";

export function fmt(t: number) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}

export function files(row: TrackRow) {
  return [row.audio_path, row.cover_path].filter(
    (p) => p && !p.startsWith("/music/"),
  );
}

// Sign in batches and reuse links across polls. Keep access tokens out of persistent storage.
const links = new Map<string, { url: string; renew: number }>();
async function resolveMedia(rows: TrackRow[]) {
  const paths = new Set(rows.flatMap(files));
  for (const path of links.keys()) if (!paths.has(path)) links.delete(path);
  const now = Date.now();
  const missing = Array.from(paths).filter(
    (p) => (links.get(p)?.renew || 0) < now,
  );
  for (let i = 0; i < missing.length; i += 50) {
    const { data, error } = await supabase()
      .storage.from(bucket)
      .createSignedUrls(missing.slice(i, i + 50), 3600);
    if (error) throw error;
    for (const file of data) {
      if (file.signedUrl)
        links.set(file.path, { url: file.signedUrl, renew: now + 45 * 60000 });
      else links.delete(file.path);
    }
  }
  return rows.map((row) => ({
    ...row,
    src: row.audio_path.startsWith("/music/")
      ? row.audio_path
      : links.get(row.audio_path)?.url || "",
    cover: links.get(row.cover_path)?.url || "",
  }));
}
export async function playlist(owner = false): Promise<Track[]> {
  const client = supabase();
  let query = client
    .from("os_tracks")
    .select(
      "id,title,artist,audio_path,cover_path,seconds,sort_order,published",
    );
  if (!owner) query = query.eq("published", true);
  const { data, error } = await query
    .order("sort_order")
    .order("created_at")
    .order("id");
  if (error) throw error;
  const rows = data as TrackRow[];
  const tracks = await resolveMedia(rows);
  return owner ? tracks : tracks.filter((t) => !!t.src);
}

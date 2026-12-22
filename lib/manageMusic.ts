import { supabase } from "./supabase";
import { bucket, files, type Track } from "./music";

export type SongDraft = {
  title: string;
  artist: string;
  seconds: number;
  mp3: File | null;
  cover: File | null;
  clearCover: boolean;
};
export const coverTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
function media() {
  return supabase().storage.from(bucket);
}

async function removeMedia(paths: string[]) {
  if (!paths.length) return "";
  try {
    const { error } = await media().remove(paths);
    if (!error) return "";
  } catch {}
  return "Storage cleanup failed. Check os-music for " + paths.join(", ") + ".";
}
export async function saveSong(
  old: Track | undefined,
  draft: SongDraft,
  publish: boolean,
  order: number,
  status: (text: string) => void,
) {
  const newFiles: string[] = [];
  const upload = async (path: string, file: File, type: string) => {
    // Multipart uploads take their MIME type from the Blob, including on iOS.
    const body = file.type === type ? file : file.slice(0, file.size, type);
    const { error } = await media().upload(path, body, {
      contentType: type,
      upsert: false,
    });
    if (error) throw error;
    newFiles.push(path);
    return path;
  };
  let audio_path = old?.audio_path,
    cover_path = draft.clearCover ? null : old?.cover_path || null;
  let writing = false;
  try {
    if (!old) {
      if (!draft.mp3 || !draft.seconds)
        throw new Error("Select a playable MP3.");
      status("Uploading audio…");
      audio_path = await upload(
        "audio/" + crypto.randomUUID() + ".mp3",
        draft.mp3,
        "audio/mpeg",
      );
    }
    if (draft.cover) {
      status("Uploading cover…");
      const type = draft.cover.type;
      cover_path = await upload(
        "covers/" + crypto.randomUUID() + "." + coverTypes[type],
        draft.cover,
        type,
      );
    }
    status("Saving track…");
    const details = {
      title: draft.title.trim(),
      artist: draft.artist.trim() || "ASHEN OS",
      published: publish,
      cover_path,
    };
    const db = supabase().from("os_tracks");
    writing = true;
    const result = await (
      old
        ? db.update(details).eq("id", old.id)
        : db.insert({
            ...details,
            audio_path,
            seconds: draft.seconds,
            sort_order: order,
          })
    )
      .select("id")
      .single();
    // A dropped response is ambiguous. Do not remove an upload a committed song may use.
    if (result.error) {
      if (result.status === 0 || result.status >= 500)
        throw new Error(
          "Couldn’t confirm the save. Refresh the playlist before retrying.",
        );
      writing = false;
      throw result.error;
    }
  } catch (e) {
    const cleanup = writing ? "" : await removeMedia(newFiles);
    if (cleanup)
      throw new Error((e.message || "Upload failed.") + " " + cleanup);
    throw e;
  }
  return old?.cover_path && old.cover_path !== cover_path
    ? removeMedia([old.cover_path])
    : "";
}
export async function deleteSong(track: Track) {
  const result = await supabase()
    .from("os_tracks")
    .delete()
    .eq("id", track.id)
    .select("id,audio_path,cover_path")
    .single();
  if (result.error) throw result.error;
  return removeMedia(files(result.data as Track));
}
export async function visibility(track: Track) {
  const { error } = await supabase()
    .from("os_tracks")
    .update({ published: !track.published })
    .eq("id", track.id)
    .select("id")
    .single();
  if (error) throw error;
  return "";
}
export async function moveSong(
  tracks: Track[],
  index: number,
  direction: number,
) {
  const ids = tracks.map((t) => t.id);
  const next = index + direction;
  [ids[index], ids[next]] = [ids[next], ids[index]];
  const { error } = await supabase().rpc("reorder_os_tracks", { ids });
  if (error) throw error;
  return "";
}

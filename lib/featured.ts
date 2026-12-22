import { baseSettings, type Video } from "./data";
export function youtubeId(raw: string) {
  const input = raw.trim();
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const url = new URL(
      /^https?:\/\//i.test(input) ? input : "https://" + input,
    );
    if (url.password || url.username || url.port) return "";
    const host = url.hostname.replace(/^(?:www\.|m\.|music\.)/, "");
    let id = "";
    if (host === "youtu.be") id = url.pathname.slice(1).replace(/\/$/, "");
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id =
        url.pathname === "/watch"
          ? url.searchParams.get("v") || ""
          : url.pathname.match(
              /^\/(?:embed|shorts|live|v)\/([\w-]{11})\/?$/,
            )?.[1] || "";
    }
    return /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}
export function pin(
  url: string,
  title: string,
  videos: Video[] = [],
): Video | null {
  const id = youtubeId(url);
  if (!id) return null;
  const known = videos.find((v) => v.id === id);
  return {
    id,
    url: "https://www.youtube.com/watch?v=" + id,
    title:
      title.trim() ||
      known?.title ||
      (id === "RepUNLq9PE8" ? baseSettings.featuredTitle : "Watch on YouTube"),
    thumbnail:
      id === "RepUNLq9PE8"
        ? "/RepUNLq9PE8.jpg"
        : "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
    views: known?.views ?? null,
    published: known?.published || "",
  };
}

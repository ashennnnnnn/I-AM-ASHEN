import { projectUrl, projectPublishableKey } from "@/lib/project-config";
import { status } from "@/supabase/functions/ashen-presence/service";
export const dynamic = "force-dynamic";
export const maxDuration = 25;
export async function GET(req: Request) {
  const view = new URL(req.url).searchParams.get("view") || "live";
  if (view !== "live" && view !== "rank")
    return new Response(null, { status: 400 });
  const config = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || projectUrl,
    key:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || projectPublishableKey,
    youtubeKey: process.env.YOUTUBE_API_KEY,
    kickId: process.env.KICK_CLIENT_ID,
    kickSecret: process.env.KICK_CLIENT_SECRET,
  };
  let result = await status(view, config);
  // If a provider fails from this hosting region, try the same checks from Supabase.
  // An explicit offline result always wins over a cached secondary response.
  const missing =
    !result ||
    ("youtube" in result
      ? result.youtube === null || result.kick === null
      : !result.kda || !result.peak);
  if (missing && config.url === projectUrl) {
    try {
      const res = await fetch(
        projectUrl + "/functions/v1/ashen-presence?view=" + view,
        {
          cache: "no-store",
          headers: { apikey: config.key },
          signal: AbortSignal.timeout(view === "rank" ? 3500 : 5600),
        },
      );
      const other = res.ok ? await res.json() : null;
      if (view === "live" && result && "youtube" in result && other) {
        result = {
          ...result,
          youtube: result.youtube ?? other.youtube ?? null,
          kick: result.kick ?? other.kick ?? null,
        };
      } else if (
        view === "rank" &&
        other &&
        (!result ||
          ("riot" in result &&
            result.riot === other.riot &&
            other.kda &&
            other.peak))
      ) {
        result = other;
      }
    } catch {}
  }
  return Response.json(result, {
    headers: {
      "Cache-Control":
        view === "rank"
          ? "public, s-maxage=300, stale-while-revalidate=45"
          : "public, s-maxage=60, stale-while-revalidate=10",
    },
  });
}

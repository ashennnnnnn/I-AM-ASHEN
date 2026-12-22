import { status } from "./service.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "X-Content-Type-Options": "nosniff",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  const key = req.headers.get("apikey");
  const valid = Object.values(
    JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"),
  );
  if (!key || !valid.includes(key))
    return new Response("Invalid API key", { status: 401, headers });
  if (req.method !== "GET")
    return new Response("Method not allowed", { status: 405, headers });
  const view = new URL(req.url).searchParams.get("view") || "live";
  if (view !== "live" && view !== "rank")
    return new Response("Unknown view", { status: 400, headers });
  const result = await status(view, {
    key,
    url: Deno.env.get("SUPABASE_URL")!,
    youtubeKey: Deno.env.get("YOUTUBE_API_KEY"),
    kickId: Deno.env.get("KICK_CLIENT_ID"),
    kickSecret: Deno.env.get("KICK_CLIENT_SECRET"),
  });
  return Response.json(result, {
    headers: {
      ...headers,
      "Cache-Control":
        view === "rank" ? "public, max-age=120" : "public, max-age=30",
    },
  });
});

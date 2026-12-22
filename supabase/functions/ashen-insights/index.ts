// Read-only public creator statistics. No caller-supplied table, columns, URL or filters.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "X-Content-Type-Options": "nosniff",
};
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const url = Deno.env.get("SUPABASE_URL")!;
async function read(
  table: "content" | "snapshots",
  fields: string,
  order: string,
  platform: string,
  count: number,
  offset = 0,
) {
  const target = new URL(url + "/rest/v1/" + table);
  target.search = new URLSearchParams({
    select: fields,
    order,
    platform,
    limit: String(count),
    offset: String(offset),
  }).toString();
  const result = await fetch(target, {
    headers: { apikey: service, Authorization: "Bearer " + service },
    signal: AbortSignal.timeout(7000),
  });
  if (!result.ok) throw Error("Statistics unavailable");
  return await result.json();
}
async function history() {
  const rows = [];
  for (;;) {
    const page = await read(
      "snapshots",
      "platform,followers,views,posts,taken_at",
      "taken_at.desc,id.desc",
      "in.(instagram,youtube)",
      1000,
      rows.length,
    );
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows.reverse();
}
const posts = (platform: string) =>
  read(
    "content",
    "platform,ext_id,title,thumb,url,views,likes,published_at",
    "published_at.desc.nullslast,id.desc",
    "eq." + platform,
    40,
  );
async function load() {
  const [snapshots, ig, yt] = await Promise.all([
    history(),
    posts("instagram"),
    posts("youtube"),
  ]);
  return {
    snapshots,
    content: [...ig, ...yt].sort(
      (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at),
    ),
  };
}
let cache: { at: number; data: Awaited<ReturnType<typeof load>> } | undefined;
let pending: ReturnType<typeof load> | undefined;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  const allowed = Object.values(
    JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"),
  );
  const key = req.headers.get("apikey");
  if (!key || !allowed.includes(key))
    return new Response("Unauthorized", { status: 401, headers });
  if (req.method !== "GET")
    return new Response("Method not allowed", { status: 405, headers });
  try {
    if (!cache || Date.now() - cache.at > 60000) {
      pending ??= load().finally(() => {
        pending = undefined;
      });
      cache = { data: await pending, at: Date.now() };
    }
    return Response.json(cache.data, {
      headers: { ...headers, "Cache-Control": "private, max-age=30" },
    });
  } catch {
    return Response.json({ error: true }, { status: 503, headers });
  }
});

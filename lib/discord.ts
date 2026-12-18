export type ServerCounts = { online: number; members: number };

export function discordCode(invite: string) {
  try {
    const link = new URL(invite);
    if (
      link.protocol !== "https:" ||
      link.username ||
      link.password ||
      link.port
    )
      return null;
    const domain = link.hostname.toLowerCase().replace(/^www\./, "");
    if (domain === "discord.gg")
      return link.pathname.match(/^\/([a-zA-Z0-9_-]{1,100})\/?$/)?.[1] || null;
    if (domain === "discord.com" || domain === "discordapp.com")
      return (
        link.pathname.match(/^\/invite\/([a-zA-Z0-9_-]{1,100})\/?$/)?.[1] ||
        null
      );
  } catch {}
  return null;
}

export async function readDiscord(
  code: string,
  signal: AbortSignal,
): Promise<ServerCounts> {
  const endpoint = new URL(
    "https://discord.com/api/v10/invites/" + encodeURIComponent(code),
  );
  endpoint.searchParams.set("with_counts", "true");
  const result = await fetch(endpoint, {
    signal,
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!result.ok) throw Error("Discord invite unavailable");
  const {
    approximate_presence_count: online,
    approximate_member_count: members,
  } = await result.json();
  if (
    !Number.isSafeInteger(online) ||
    !Number.isSafeInteger(members) ||
    online < 0 ||
    members < 0
  )
    throw Error("No server counts");
  return { online, members };
}

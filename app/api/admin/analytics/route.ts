import { ownerStatus, recordDay } from "@/lib/analytics-server";
import { projectPublishableKey, projectUrl } from "@/lib/project-config";
export const dynamic = "force-dynamic";
export const maxDuration = 45;
async function owner(req: Request) {
  const authorization = req.headers.get("authorization");
  if (!authorization || !/^Bearer [^\s]+$/.test(authorization)) return false;
  try {
    const root = process.env.NEXT_PUBLIC_SUPABASE_URL || projectUrl;
    if (
      process.env.SUPABASE_URL &&
      new URL(process.env.SUPABASE_URL).origin !== new URL(root).origin
    )
      return false;
    const r = await fetch(root + "/rest/v1/rpc/is_os_admin", {
      method: "POST",
      headers: {
        authorization,
        apikey:
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          projectPublishableKey,
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    return r.ok && (await r.json()) === true;
  } catch {
    return false;
  }
}
const denied = () => new Response("Unauthorized", { status: 401 });
export async function GET(req: Request) {
  if (!(await owner(req))) return denied();
  try {
    return Response.json(await ownerStatus(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: true }, { status: 503 });
  }
}
export async function POST(req: Request) {
  if (!(await owner(req))) return denied();
  return recordDay(true);
}

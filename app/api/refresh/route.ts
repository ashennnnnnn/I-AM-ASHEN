import { statistics } from "@/lib/analytics-server";
export const dynamic = "force-dynamic";
export const maxDuration = 25;
// Visitors can re-check the data, never write arbitrary measurements or trigger cron.
export async function POST() {
  return Response.json(await statistics(true), {
    headers: { "Cache-Control": "no-store" },
  });
}

import { feedFrom } from "@/lib/analytics";
import { statistics } from "@/lib/analytics-server";
export const dynamic = "force-dynamic";
export const maxDuration = 25;
export async function GET() {
  const data = await statistics();
  return Response.json(feedFrom(data), {
    headers: {
      "Cache-Control": data.offline
        ? "no-store"
        : "public, s-maxage=120, stale-while-revalidate=30",
    },
  });
}

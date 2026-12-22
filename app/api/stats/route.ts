import { statistics } from "@/lib/analytics-server";
export const dynamic = "force-dynamic";
export const maxDuration = 25;
export async function GET() {
  const result = await statistics();
  return Response.json(result, {
    headers: {
      "Cache-Control":
        result.offline || result.failed?.length
          ? "no-store"
          : "public, s-maxage=120, stale-while-revalidate=30",
    },
  });
}

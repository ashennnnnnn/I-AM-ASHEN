import { useEffect, useCallback, useState, useRef, useMemo } from "react";
import {
  clean,
  initialData,
  readHistory,
  feedFrom,
  merge,
  type Data,
} from "@/lib/analytics";

export function useInsights() {
  const [data, set] = useState<Data>(initialData);
  const [busy, working] = useState(true),
    [notice, say] = useState("");
  const request = useRef<AbortController | null>(null);
  const reload = useCallback(async (manual = false) => {
    if (request.current || document.hidden) return;
    const run = (request.current = new AbortController());
    const limit = setTimeout(() => run.abort(), 21000);
    working(true);
    say("");
    try {
      let next: Data;
      if (process.env.NEXT_PUBLIC_GLASS_PREVIEW === "true") {
        next = await readHistory(run.signal);
      } else {
        const res = await fetch(manual ? "/api/refresh" : "/api/stats", {
          signal: run.signal,
          method: manual ? "POST" : "GET",
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        next = clean(await res.json());
      }
      if (request.current !== run) return;
      if (!next.snapshots.length) throw Error();
      set((prev) => {
        // Only retain an older copy when the network or one platform is unavailable.
        if (next.offline || next.failed?.length) return merge(prev, next);
        return next;
      });
      if (next.offline)
        say("History is offline. Showing the last available figures.");
      else if (next.failed?.length)
        say(
          "Some figures could not refresh. Their last saved values are shown.",
        );
      else if (manual) say("Checked for updates");
    } catch {
      if (request.current === run)
        say("Couldn’t refresh. Showing the last saved figures.");
    } finally {
      clearTimeout(limit);
      if (request.current === run) {
        request.current = null;
        working(false);
      }
    }
  }, []);
  useEffect(() => {
    const check = () => void reload();
    check();
    const timer = setInterval(check, 900000);
    document.addEventListener("visibilitychange", check);
    return () => {
      request.current?.abort();
      request.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [reload]);
  useEffect(() => {
    if (notice !== "Checked for updates") return;
    const t = setTimeout(() => say(""), 3300);
    return () => clearTimeout(t);
  }, [notice]);
  const feed = useMemo(() => feedFrom(data), [data]);
  return { data, busy, reload, notice, feed };
}
export type InsightsState = ReturnType<typeof useInsights>;

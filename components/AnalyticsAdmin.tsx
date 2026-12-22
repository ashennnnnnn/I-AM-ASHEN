"use client";
import { useState, useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { platforms, type Platform } from "@/lib/analytics";
type Check = { missing: string[] } & Record<
  Platform,
  {
    taken_at: string;
    followers: number | null;
    posts: number | null;
    views: number | null;
  } | null
>;
const labels = { instagram: "Instagram", youtube: "YouTube" };
const outcomes: Record<string, string> = {
  saved: "Saved",
  recent: "Already up to date",
  missing: "Missing credentials",
  failed: "Sync failed. Check the API and database credentials.",
  partial: "Totals saved. Some metrics or posts were unavailable.",
};
async function api(method: string) {
  const session = (await supabase()?.auth.getSession())?.data.session;
  if (!session) throw Error();
  const r = await fetch("/api/admin/analytics", {
    method,
    cache: "no-store",
    headers: { Authorization: "Bearer " + session.access_token },
  });
  const body = await r.json();
  if (body.error || (!r.ok && !body.instagram)) throw Error();
  return body;
}
export default function AnalyticsAdmin() {
  const [check, set] = useState<Check | null>(null),
    [busy, work] = useState(true),
    [notes, report] = useState<Record<string, string>>({}),
    [error, fail] = useState(false);
  async function query(write = false) {
    work(true);
    fail(false);
    try {
      if (write) report(await api("POST"));
      set(await api("GET"));
    } catch {
      fail(true);
    } finally {
      work(false);
    }
  }
  useEffect(() => {
    void query();
  }, []);
  return (
    <section className="form-card ins-admin">
      <div className="admin-nav">
        <h2>Analytics</h2>
        <button
          className="action"
          disabled={busy}
          onClick={() => query(!!check && !error)}
        >
          <RefreshCw />
          {busy ? "Checking…" : error ? "Retry" : "Sync now"}
        </button>
      </div>
      {error && (
        <p role="alert">
          Couldn’t read analytics. Check your sign-in and Supabase settings.
        </p>
      )}
      {!!check?.missing?.length && (
        <p>Missing server variables — {check.missing.join(", ")}</p>
      )}
      <div className="ins-admin-stats" role="status">
        {platforms.map((p) => (
          <div key={p}>
            <strong>{labels[p]}</strong>
            {check?.[p] ? (
              <>
                <span>
                  {check[p].followers?.toLocaleString("en-IN") ?? "—"}{" "}
                  {p === "instagram" ? "followers" : "subscribers"}
                </span>
                <small>
                  Saved{" "}
                  {new Date(check[p].taken_at).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}{" "}
                  IST
                </small>
              </>
            ) : (
              <small>{busy ? "Checking…" : "No saved result available"}</small>
            )}
            {notes[p] && <small>{outcomes[notes[p]]}</small>}
          </div>
        ))}
      </div>
      <small>
        Daily sync is scheduled for 08:30 IST. Manual sync skips updates saved
        in the last two minutes.
      </small>
      <a
        className="action"
        href="/?analytics=full"
        target="_blank"
        rel="noreferrer"
      >
        Full analytics
      </a>
    </section>
  );
}

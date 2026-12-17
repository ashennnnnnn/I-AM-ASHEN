"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { baseSettings, Project, Settings } from "@/lib/data";
const blank = (): Project => ({
  id: crypto.randomUUID(),
  name: "",
  category: "Collaboration",
  description: "",
  url: "",
  image: "",
  code: "",
  sort_order: 0,
  published: false,
  featured: false,
});
export default function Admin() {
  const [authorized, setAuthorized] = useState(false),
    [loading, setLoading] = useState(true),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [feedback, setFeedback] = useState(""),
    [projects, setProjects] = useState<Project[]>([]),
    [settings, setSettings] = useState<Settings>(baseSettings);
  async function load() {
    const s = supabase();
    if (!s) {
      setFeedback(
        "Supabase is not configured. Add the required environment variables first.",
      );
      setLoading(false);
      return;
    }
    const {
      data: { session },
    } = await s.auth.getSession();
    if (session) {
      const { data, error } = await s.rpc("is_os_admin");
      if (!error && data === true) {
        setAuthorized(true);
        const [a, b] = await Promise.all([
          s.from("os_projects").select("*").order("sort_order"),
          s.from("os_settings").select("data").eq("id", 1).maybeSingle(),
        ]);
        if (a.error || b.error)
          setFeedback("Database setup incomplete. Run the SQL migration.");
        else {
          setProjects((a.data || []) as unknown as Project[]);
          setSettings({ ...baseSettings, ...(b.data as any)?.data });
        }
      } else {
        setAuthorized(false);
        setFeedback(
          "This account is not authorized. Add your user ID to os_admins.",
        );
      }
    }
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);
  async function signin(e: React.FormEvent) {
    e.preventDefault();
    const s = supabase();
    if (!s) return;
    setFeedback("Signing in…");
    const { error } = await s.auth.signInWithPassword({ email, password });
    setPassword("");
    if (error) setFeedback(error.message);
    else {
      setFeedback("");
      await load();
    }
  }
  function update(id: string, k: keyof Project, v: any) {
    setProjects((p) => p.map((x) => (x.id === id ? { ...x, [k]: v } : x)));
  }
  async function saveProject(p: Project) {
    const s = supabase();
    if (!s) return;
    if (!p.name.trim()) {
      setFeedback("Project name is required.");
      return;
    }
    const { error } = await s.from("os_projects").upsert(p as any);
    setFeedback(error ? error.message : "Saved " + p.name);
  }
  async function upload(p: Project, file: File) {
    const s = supabase();
    if (!s) return;
    if (
      file.size > 5242880 ||
      !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
        file.type,
      )
    ) {
      setFeedback("Choose a PNG, JPEG, WebP or GIF under 5 MB.");
      return;
    }
    setFeedback("Uploading image…");
    const path =
      p.id + "/" + crypto.randomUUID() + "." + file.type.split("/")[1];
    const { error } = await s.storage
      .from("os-assets")
      .upload(path, file, { contentType: file.type });
    if (error) {
      setFeedback(error.message);
      return;
    }
    update(
      p.id,
      "image",
      s.storage.from("os-assets").getPublicUrl(path).data.publicUrl,
    );
    setFeedback("Image uploaded. Save the card to publish the change.");
  }
  async function remove(p: Project) {
    if (!confirm("Delete " + (p.name || "this card") + "?")) return;
    const s = supabase();
    if (!s) return;
    const { error } = await s.from("os_projects").delete().eq("id", p.id);
    if (error) setFeedback(error.message);
    else {
      setProjects((old) => old.filter((x) => x.id !== p.id));
      setFeedback("Card removed.");
    }
  }
  async function saveSettings() {
    const s = supabase();
    if (!s) return;
    const { error } = await s
      .from("os_settings")
      .upsert({ id: 1, data: settings } as any);
    setFeedback(error ? error.message : "Profile and settings saved.");
  }
  return (
    <main className="admin">
      <div className="admin-nav">
        <a href="/">ASHEN OS</a>
        {authorized && (
          <button
            className="action"
            onClick={async () => {
              await supabase()?.auth.signOut();
              setAuthorized(false);
              setFeedback("Signed out.");
            }}
          >
            Sign out
          </button>
        )}
      </div>
      <h1>Owner dashboard</h1>
      <p role="status" className="feedback">
        {feedback}
      </p>
      {loading ? (
        <p>Checking session…</p>
      ) : !authorized ? (
        <form className="form-card" onSubmit={signin}>
          <h2>Sign in</h2>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              value={email}
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="action" type="submit">
            Sign in
          </button>
        </form>
      ) : (
        <>
          <div className="admin-nav">
            <h2>Partners & projects</h2>
            <button
              className="action"
              onClick={() =>
                setProjects((p) => [...p, { ...blank(), sort_order: p.length }])
              }
            >
              + New card
            </button>
          </div>
          {projects.map((p) => (
            <details open key={p.id} className="form-card">
              <summary>
                {p.name || "New card"} · {p.published ? "Published" : "Hidden"}
              </summary>
              <div className="form-row">
                <label>
                  Name
                  <input
                    value={p.name}
                    onChange={(e) => update(p.id, "name", e.target.value)}
                  />
                </label>
                <label>
                  Category
                  <select
                    value={p.category}
                    onChange={(e) => update(p.id, "category", e.target.value)}
                  >
                    {[
                      "Collaboration",
                      "Store",
                      "Project",
                      "Esports",
                      "Partner",
                    ].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Description
                <textarea
                  value={p.description}
                  onChange={(e) => update(p.id, "description", e.target.value)}
                />
              </label>
              <label>
                Website URL
                <input
                  value={p.url}
                  placeholder="https://..."
                  onChange={(e) => update(p.id, "url", e.target.value)}
                />
              </label>
              <label>
                Image URL (public HTTPS image)
                <input
                  value={p.image}
                  onChange={(e) => update(p.id, "image", e.target.value)}
                />
              </label>
              <label>
                Or upload an image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) upload(p, file);
                  }}
                />
              </label>
              <div className="form-row">
                <label>
                  Discount code
                  <input
                    value={p.code}
                    onChange={(e) => update(p.id, "code", e.target.value)}
                  />
                </label>
                <label>
                  Display order
                  <input
                    type="number"
                    value={p.sort_order}
                    onChange={(e) =>
                      update(p.id, "sort_order", Number(e.target.value))
                    }
                  />
                </label>
              </div>
              <div className="checks">
                <label>
                  <input
                    type="checkbox"
                    checked={p.published}
                    onChange={(e) =>
                      update(p.id, "published", e.target.checked)
                    }
                  />{" "}
                  Published
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={p.featured}
                    onChange={(e) => update(p.id, "featured", e.target.checked)}
                  />{" "}
                  Featured
                </label>
              </div>
              <button className="action" onClick={() => saveProject(p)}>
                Save card
              </button>
              <button className="action danger" onClick={() => remove(p)}>
                Delete
              </button>
            </details>
          ))}
          <h2>Profile & links</h2>
          <div className="form-card">
            {(Object.keys(baseSettings) as (keyof Settings)[]).map((k) => (
              <label key={k}>
                {k === "bio"
                  ? "Bio"
                  : k === "gear"
                    ? "Gear (one item per line)"
                    : k === "liveOverride"
                      ? "Live status override"
                      : k === "streamUrl"
                        ? "Manual stream URL"
                        : k[0].toUpperCase() + k.slice(1)}
                {k === "liveOverride" ? (
                  <select
                    value={settings[k]}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, [k]: e.target.value }))
                    }
                  >
                    <option value="auto">Automatic</option>
                    <option value="live">Force live</option>
                    <option value="offline">Force offline</option>
                  </select>
                ) : ["bio", "gear"].includes(k) ? (
                  <textarea
                    value={settings[k]}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, [k]: e.target.value }))
                    }
                  />
                ) : (
                  <input
                    value={settings[k]}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, [k]: e.target.value }))
                    }
                  />
                )}
              </label>
            ))}
            <button className="action" onClick={saveSettings}>
              Save settings
            </button>
          </div>
        </>
      )}
    </main>
  );
}

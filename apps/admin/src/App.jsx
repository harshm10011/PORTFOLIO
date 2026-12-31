import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Briefcase,
  Code2,
  Download,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  User,
} from "lucide-react";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "profile", label: "Welcome & Brand", icon: User },
  { id: "caseStudies", label: "Case Studies", icon: FolderKanban },
  { id: "vibeProjects", label: "Vibe Coded", icon: Code2 },
  { id: "experience", label: "Experience", icon: Briefcase },
  { id: "beyondWork", label: "Notice Board", icon: StickyNote },
  { id: "bookshelf", label: "Bookshelf", icon: Sparkles },
  { id: "chapters", label: "About Chapters", icon: BookOpen },
  { id: "kindWords", label: "Kind Words", icon: Mail },
  { id: "socialLinks", label: "Console & Links", icon: Link2 },
];

const TOKEN_KEY = "harsh_admin_token";

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function moveItem(arr, idx, dir) {
  const next = [...arr];
  const target = idx + dir;
  if (target < 0 || target >= next.length) return arr;
  [next[idx], next[target]] = [next[target], next[idx]];
  return next;
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState("");

  const [tab, setTab] = useState("dashboard");
  const [doc, setDoc] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  function notify(msg, isErr = false) {
    setToast({ msg, isErr });
    setTimeout(() => setToast(null), 2600);
  }

  // Verify token on boot
  useEffect(() => {
    async function check() {
      if (!token) {
        setAuthed(false);
        setChecking(false);
        return;
      }
      try {
        const res = await fetch("/api/auth/verify", { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          setAuthed(true);
          const cRes = await fetch("/api/content");
          setDoc(await cRes.json());
        } else {
          localStorage.removeItem(TOKEN_KEY);
          setToken("");
          setAuthed(false);
        }
      } catch {
        setLoginErr("API server unreachable. Make sure port 3001 is running.");
      } finally {
        setChecking(false);
      }
    }
    check();
  }, [token]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginErr("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginErr(data.error || "Login failed.");
        return;
      }
      localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
      setPassword("");
    } catch {
      setLoginErr("Could not reach API server on port 3001.");
    }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setAuthed(false);
    setDoc(null);
  }

  function patch(updater) {
    setDoc((prev) => {
      const next = structuredClone(prev);
      updater(next);
      return next;
    });
    setDirty(true);
  }

  async function saveAll() {
    if (!doc) return;
    setSaving(true);
    try {
      const res = await fetch("/api/content", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(doc),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) logout();
        throw new Error(data.error || "Save failed");
      }
      setDoc(data);
      setDirty(false);
      notify("Saved & pushed live to portfolio!");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  }

  async function resetDefaults() {
    if (!window.confirm("Reset all portfolio sections back to starter defaults?")) return;
    try {
      const res = await fetch("/api/content/reset", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");
      setDoc(data);
      setDirty(false);
      notify("Restored starter defaults.");
    } catch (err) {
      notify(err.message, true);
    }
  }

  async function uploadFile(file, onUrl) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ filename: file.name, dataUrl: reader.result }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed");
        onUrl(data.url);
        notify(`Uploaded ${file.name}`);
      } catch (err) {
        notify(err.message, true);
      }
    };
    reader.readAsDataURL(file);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.profile) throw new Error("Invalid backup JSON (missing profile)");
        setDoc(parsed);
        setDirty(true);
        notify("Imported JSON — click Save Live to publish!");
      } catch (err) {
        notify(err.message, true);
      }
    };
    reader.readAsText(file);
  }

  if (checking) {
    return <div className="login-page"><p style={{ color: "#9e9bc2" }}>Checking session…</p></div>;
  }

  if (!authed || !doc) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={handleLogin}>
          <span className="login-badge">PORTFOLIO STUDIO · ADMIN CMS</span>
          <h1>Sign in to edit</h1>
          <p>Changes you save here sync instantly to your live 3D bedroom portfolio on port 5175.</p>
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          {loginErr && <div className="login-error">{loginErr}</div>}
          <button className="btn primary full" type="submit">Unlock Admin Panel</button>
          <div className="login-hint">
            Default password is stored in <code>apps/api/.env</code>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand-row">
          <strong>{doc.profile.name}</strong>
          <span>3D Portfolio Admin CMS</span>
        </div>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} className={`nav-item ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
        <div className="sidebar-spacer" />
        <a className="nav-item" href="http://localhost:5175" target="_blank" rel="noreferrer">
          <ExternalLink size={16} />
          <span>Open Live Site</span>
        </a>
        <button className="nav-item" onClick={logout}>
          <LogOut size={16} />
          <span>Sign out</span>
        </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h2>{TABS.find((t) => t.id === tab)?.label}</h2>
            <span>Last saved: {doc.updatedAt ? new Date(doc.updatedAt).toLocaleString() : "—"}</span>
          </div>
          <div className="topbar-actions">
            <span className={`status-badge ${dirty ? "dirty" : ""}`}>
              {dirty ? "Unsaved changes" : "Synced live"}
            </span>
            <button className="btn primary" onClick={saveAll} disabled={saving || !dirty}>
              <Save size={14} />
              <span>{saving ? "Saving…" : "Save Live"}</span>
            </button>
          </div>
        </header>

        <div className="content-body">
          {/* DASHBOARD */}
          {tab === "dashboard" && (
            <>
              <div className="stats-grid">
                <div className="stat-card"><span>Case Studies</span><strong>{doc.caseStudies.length}</strong></div>
                <div className="stat-card"><span>Vibe Coded</span><strong>{doc.vibeProjects.length}</strong></div>
                <div className="stat-card"><span>Experience Roles</span><strong>{doc.experience.length}</strong></div>
                <div className="stat-card"><span>Notice Notes</span><strong>{doc.beyondWork.length}</strong></div>
                <div className="stat-card"><span>Story Chapters</span><strong>{doc.chapters.length}</strong></div>
                <div className="stat-card"><span>Kind Words</span><strong>{doc.kindWords.length}</strong></div>
                <div className="stat-card"><span>Social Links</span><strong>{doc.socialLinks.length}</strong></div>
              </div>

              <div className="panel-card">
                <h3>Connected Portfolio</h3>
                <div className="preview-strip">
                  <p style={{ fontSize: 13, color: "#9e9bc2", maxWidth: 520, lineHeight: 1.6 }}>
                    Your Admin Panel pushes real-time updates to your 3D Blender + Bloodshot portfolio via Server-Sent Events.
                    Click any tab on the left to add new projects, swap links, upload cover images or a résumé PDF, and hit <strong>Save Live</strong>.
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <a className="btn primary" href="http://localhost:5175" target="_blank" rel="noreferrer">
                      <ExternalLink size={14} /> Open 3D Portfolio
                    </a>
                    <button className="btn" onClick={exportJson}><Download size={14} /> Export JSON</button>
                    <label className="btn" style={{ cursor: "pointer" }}>
                      <Upload size={14} /> Import JSON
                      <input type="file" accept="application/json" hidden onChange={(e) => importJson(e.target.files?.[0])} />
                    </label>
                    <button className="btn danger" onClick={resetDefaults}><RotateCcw size={14} /> Reset Defaults</button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* PROFILE / WELCOME */}
          {tab === "profile" && (
            <>
              <div className="panel-card">
                <h3>Hero / Welcome Section</h3>
                <div className="form-grid">
                  <Field label="Eyebrow" value={doc.profile.eyebrow} onChange={(v) => patch((d) => { d.profile.eyebrow = v; })} />
                  <Field label="Full Name" value={doc.profile.name} onChange={(v) => patch((d) => { d.profile.name = v; })} />
                  <Field label="Role (inside Figma box)" value={doc.profile.role} onChange={(v) => patch((d) => { d.profile.role = v; })} />
                  <Field label="Browser Tab Title" value={doc.profile.pageTitle} onChange={(v) => patch((d) => { d.profile.pageTitle = v; })} />
                  <Field label="Left Cursor Badge" value={doc.profile.badgeLeft} onChange={(v) => patch((d) => { d.profile.badgeLeft = v; })} />
                  <Field label="Right Cursor Badge" value={doc.profile.badgeRight} onChange={(v) => patch((d) => { d.profile.badgeRight = v; })} />
                  <Field label="Intro Start" value={doc.profile.introBefore} onChange={(v) => patch((d) => { d.profile.introBefore = v; })} />
                  <Field label="Highlight Pill 1" value={doc.profile.introPill1} onChange={(v) => patch((d) => { d.profile.introPill1 = v; })} />
                  <Field label="Intro Middle" value={doc.profile.introMid} onChange={(v) => patch((d) => { d.profile.introMid = v; })} />
                  <Field label="Highlight Pill 2" value={doc.profile.introPill2} onChange={(v) => patch((d) => { d.profile.introPill2 = v; })} />
                  <Field full label="Intro End" value={doc.profile.introAfter} onChange={(v) => patch((d) => { d.profile.introAfter = v; })} />
                  <Field label="Scroll Prompt" value={doc.profile.scrollPrompt} onChange={(v) => patch((d) => { d.profile.scrollPrompt = v; })} />
                  <Field label="Accent Color" type="color" value={doc.profile.accentColor} onChange={(v) => patch((d) => { d.profile.accentColor = v; })} />
                  <Field label="Secondary Accent" type="color" value={doc.profile.secondaryColor} onChange={(v) => patch((d) => { d.profile.secondaryColor = v; })} />
                </div>
              </div>

              <div className="panel-card">
                <h3>Résumé & Monitor OS</h3>
                <div className="form-grid">
                  <Field label="Résumé Button Text" value={doc.profile.resumeLabel} onChange={(v) => patch((d) => { d.profile.resumeLabel = v; })} />
                  <div className="field">
                    <label>Résumé URL or Upload PDF</label>
                    <div className="upload-row">
                      <input value={doc.profile.resumeUrl} onChange={(e) => patch((d) => { d.profile.resumeUrl = e.target.value; })} />
                      <label className="btn sm" style={{ cursor: "pointer" }}>
                        <Upload size={12} /> PDF
                        <input type="file" accept=".pdf" hidden onChange={(e) => uploadFile(e.target.files?.[0], (url) => patch((d) => { d.profile.resumeUrl = url; }))} />
                      </label>
                    </div>
                  </div>
                  <Field label="Monitor OS Label" value={doc.monitor.osLabel} onChange={(v) => patch((d) => { d.monitor.osLabel = v; })} />
                  <div className="field">
                    <label>Monitor Wallpaper (Bloodshot default)</label>
                    <div className="upload-row">
                      <input value={doc.monitor.wallpaperUrl} onChange={(e) => patch((d) => { d.monitor.wallpaperUrl = e.target.value; })} />
                      <label className="btn sm" style={{ cursor: "pointer" }}>
                        <Upload size={12} /> Img
                        <input type="file" accept="image/*" hidden onChange={(e) => uploadFile(e.target.files?.[0], (url) => patch((d) => { d.monitor.wallpaperUrl = url; }))} />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* CASE STUDIES */}
          {tab === "caseStudies" && (
            <div className="panel-card">
              <h3>
                <span>Case Studies ({doc.caseStudies.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    d.caseStudies.unshift({
                      id: uid("cs"),
                      title: "New Case Study",
                      subtitle: "Short description of the problem & result",
                      tag: "Product Design",
                      year: String(new Date().getFullYear()),
                      accent: "#ff7a3d",
                      linkType: "modal",
                      url: "",
                      summary: "",
                      problem: "",
                      solution: "",
                      impact: "",
                      role: "Product Designer",
                      duration: "4 weeks",
                      coverColor: "linear-gradient(135deg, #2d2658 0%, #5b3b8c 55%, #e88d67 100%)",
                      imageUrl: "",
                    });
                  })}
                >
                  <Plus size={14} /> Add Case Study
                </button>
              </h3>
              <div className="item-list">
                {doc.caseStudies.map((cs, i) => (
                  <ItemCard
                    key={cs.id}
                    title={cs.title || "Untitled"}
                    onUp={() => patch((d) => { d.caseStudies = moveItem(d.caseStudies, i, -1); })}
                    onDown={() => patch((d) => { d.caseStudies = moveItem(d.caseStudies, i, 1); })}
                    onDelete={() => patch((d) => { d.caseStudies.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Title" value={cs.title} onChange={(v) => patch((d) => { d.caseStudies[i].title = v; })} />
                      <Field label="Subtitle" value={cs.subtitle} onChange={(v) => patch((d) => { d.caseStudies[i].subtitle = v; })} />
                      <Field label="Tag" value={cs.tag} onChange={(v) => patch((d) => { d.caseStudies[i].tag = v; })} />
                      <Field label="Year" value={cs.year} onChange={(v) => patch((d) => { d.caseStudies[i].year = v; })} />
                      <Field label="Role" value={cs.role} onChange={(v) => patch((d) => { d.caseStudies[i].role = v; })} />
                      <Field label="Duration" value={cs.duration} onChange={(v) => patch((d) => { d.caseStudies[i].duration = v; })} />
                      <div className="field">
                        <label>Open Mode</label>
                        <select value={cs.linkType} onChange={(e) => patch((d) => { d.caseStudies[i].linkType = e.target.value; })}>
                          <option value="modal">In-page Case Study Dialog</option>
                          <option value="external">External URL (Figma/Behance)</option>
                        </select>
                      </div>
                      <Field label="External URL (optional)" value={cs.url} onChange={(v) => patch((d) => { d.caseStudies[i].url = v; })} />
                      <div className="field full">
                        <label>Cover Image URL (optional upload)</label>
                        <div className="upload-row">
                          <input value={cs.imageUrl} placeholder="Leave blank to use CSS gradient" onChange={(e) => patch((d) => { d.caseStudies[i].imageUrl = e.target.value; })} />
                          <label className="btn sm" style={{ cursor: "pointer" }}>
                            <Upload size={12} /> Upload
                            <input type="file" accept="image/*" hidden onChange={(e) => uploadFile(e.target.files?.[0], (url) => patch((d) => { d.caseStudies[i].imageUrl = url; }))} />
                          </label>
                        </div>
                      </div>
                      <Field full area label="Overview" value={cs.summary} onChange={(v) => patch((d) => { d.caseStudies[i].summary = v; })} />
                      <Field full area label="Problem" value={cs.problem} onChange={(v) => patch((d) => { d.caseStudies[i].problem = v; })} />
                      <Field full area label="Solution" value={cs.solution} onChange={(v) => patch((d) => { d.caseStudies[i].solution = v; })} />
                      <Field full area label="Impact" value={cs.impact} onChange={(v) => patch((d) => { d.caseStudies[i].impact = v; })} />
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* VIBE CODED */}
          {tab === "vibeProjects" && (
            <div className="panel-card">
              <h3>
                <span>Vibe Coded Projects ({doc.vibeProjects.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    d.vibeProjects.unshift({
                      id: uid("vp"),
                      title: "New Project",
                      tagline: "Short punchy summary",
                      tech: "React · Three.js",
                      year: String(new Date().getFullYear()),
                      url: "https://example.com",
                      accent: "#38bdf8",
                      coverColor: "linear-gradient(135deg, #1a224a 0%, #4d5ba6 55%, #f4a4a4 100%)",
                      imageUrl: "",
                    });
                  })}
                >
                  <Plus size={14} /> Add Project
                </button>
              </h3>
              <div className="item-list">
                {doc.vibeProjects.map((vp, i) => (
                  <ItemCard
                    key={vp.id}
                    title={vp.title || "Untitled"}
                    onUp={() => patch((d) => { d.vibeProjects = moveItem(d.vibeProjects, i, -1); })}
                    onDown={() => patch((d) => { d.vibeProjects = moveItem(d.vibeProjects, i, 1); })}
                    onDelete={() => patch((d) => { d.vibeProjects.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Title" value={vp.title} onChange={(v) => patch((d) => { d.vibeProjects[i].title = v; })} />
                      <Field label="Year" value={vp.year} onChange={(v) => patch((d) => { d.vibeProjects[i].year = v; })} />
                      <Field full label="Tagline" value={vp.tagline} onChange={(v) => patch((d) => { d.vibeProjects[i].tagline = v; })} />
                      <Field label="Tech Stack" value={vp.tech} onChange={(v) => patch((d) => { d.vibeProjects[i].tech = v; })} />
                      <Field label="Live URL" value={vp.url} onChange={(v) => patch((d) => { d.vibeProjects[i].url = v; })} />
                      <div className="field full">
                        <label>Cover Image (optional upload)</label>
                        <div className="upload-row">
                          <input value={vp.imageUrl} placeholder="Leave blank for gradient" onChange={(e) => patch((d) => { d.vibeProjects[i].imageUrl = e.target.value; })} />
                          <label className="btn sm" style={{ cursor: "pointer" }}>
                            <Upload size={12} /> Upload
                            <input type="file" accept="image/*" hidden onChange={(e) => uploadFile(e.target.files?.[0], (url) => patch((d) => { d.vibeProjects[i].imageUrl = url; }))} />
                          </label>
                        </div>
                      </div>
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* EXPERIENCE */}
          {tab === "experience" && (
            <div className="panel-card">
              <h3>
                <span>Experience Timeline ({doc.experience.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    d.experience.unshift({
                      id: uid("exp"),
                      year: String(new Date().getFullYear()),
                      badge: "",
                      discipline: "Product Design",
                      company: "Company Name",
                      role: "Your Role",
                      period: "2026 – Present",
                      location: "Remote",
                      summary: "What you designed, built, or shipped.",
                    });
                  })}
                >
                  <Plus size={14} /> Add Role
                </button>
              </h3>
              <div className="form-grid" style={{ marginBottom: 18 }}>
                <Field label="Section Heading" value={doc.experienceHeading} onChange={(v) => patch((d) => { d.experienceHeading = v; })} />
                <Field label="Poster Eyebrow" value={doc.experiencePosterEyebrow} onChange={(v) => patch((d) => { d.experiencePosterEyebrow = v; })} />
                <Field full label="Poster Quote" value={doc.experiencePosterQuote} onChange={(v) => patch((d) => { d.experiencePosterQuote = v; })} />
                <Field full label="Bottom Progression Line" value={doc.experienceProgression} onChange={(v) => patch((d) => { d.experienceProgression = v; })} />
              </div>
              <div className="item-list">
                {doc.experience.map((exp, i) => (
                  <ItemCard
                    key={exp.id}
                    title={`${exp.year} · ${exp.company}`}
                    onUp={() => patch((d) => { d.experience = moveItem(d.experience, i, -1); })}
                    onDown={() => patch((d) => { d.experience = moveItem(d.experience, i, 1); })}
                    onDelete={() => patch((d) => { d.experience.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Year" value={exp.year} onChange={(v) => patch((d) => { d.experience[i].year = v; })} />
                      <Field label="Badge (e.g. NOW)" value={exp.badge} onChange={(v) => patch((d) => { d.experience[i].badge = v; })} />
                      <Field label="Company" value={exp.company} onChange={(v) => patch((d) => { d.experience[i].company = v; })} />
                      <Field label="Role" value={exp.role} onChange={(v) => patch((d) => { d.experience[i].role = v; })} />
                      <Field label="Period" value={exp.period} onChange={(v) => patch((d) => { d.experience[i].period = v; })} />
                      <Field label="Location" value={exp.location} onChange={(v) => patch((d) => { d.experience[i].location = v; })} />
                      <Field full area label="Summary" value={exp.summary} onChange={(v) => patch((d) => { d.experience[i].summary = v; })} />
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* BEYOND WORK */}
          {tab === "beyondWork" && (
            <div className="panel-card">
              <h3>
                <span>Notice Board Sticky Notes ({doc.beyondWork.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    d.beyondWork.push({ id: uid("bw"), tag: "IDEA", title: "New Note", body: "Write something you're excited about.", color: "#ff9b54", rotate: 0 });
                  })}
                >
                  <Plus size={14} /> Add Note
                </button>
              </h3>
              <div className="item-list">
                {doc.beyondWork.map((bw, i) => (
                  <ItemCard
                    key={bw.id}
                    title={bw.title}
                    onUp={() => patch((d) => { d.beyondWork = moveItem(d.beyondWork, i, -1); })}
                    onDown={() => patch((d) => { d.beyondWork = moveItem(d.beyondWork, i, 1); })}
                    onDelete={() => patch((d) => { d.beyondWork.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Tag" value={bw.tag} onChange={(v) => patch((d) => { d.beyondWork[i].tag = v; })} />
                      <Field label="Color" type="color" value={bw.color} onChange={(v) => patch((d) => { d.beyondWork[i].color = v; })} />
                      <Field full label="Title" value={bw.title} onChange={(v) => patch((d) => { d.beyondWork[i].title = v; })} />
                      <Field full area label="Body" value={bw.body} onChange={(v) => patch((d) => { d.beyondWork[i].body = v; })} />
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* BOOKSHELF */}
          {tab === "bookshelf" && (
            <div className="panel-card">
              <h3>
                <span>Bookshelf Spines ({doc.bookshelf.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    d.bookshelf.push({
                      id: uid("bk"),
                      label: "NEW",
                      color: "#60a5fa",
                      title: "New Book Title",
                      author: "Author Name",
                      note: "Add your key takeaway or favorite note from this book.",
                      url: "",
                    });
                  })}
                >
                  <Plus size={14} /> Add Book
                </button>
              </h3>
              <div className="item-list">
                {doc.bookshelf.map((bk, i) => (
                  <ItemCard
                    key={bk.id}
                    title={`${bk.label} — ${bk.title || "Untitled"}`}
                    onUp={() => patch((d) => { d.bookshelf = moveItem(d.bookshelf, i, -1); })}
                    onDown={() => patch((d) => { d.bookshelf = moveItem(d.bookshelf, i, 1); })}
                    onDelete={() => patch((d) => { d.bookshelf.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Spine Label" value={bk.label} onChange={(v) => patch((d) => { d.bookshelf[i].label = v; })} />
                      <Field label="Color" type="color" value={bk.color} onChange={(v) => patch((d) => { d.bookshelf[i].color = v; })} />
                      <Field label="Full Title" value={bk.title} onChange={(v) => patch((d) => { d.bookshelf[i].title = v; })} />
                      <Field label="Author" value={bk.author} onChange={(v) => patch((d) => { d.bookshelf[i].author = v; })} />
                      <Field full area label="Note / Takeaway" value={bk.note} onChange={(v) => patch((d) => { d.bookshelf[i].note = v; })} />
                      <Field full label="External Link (optional)" value={bk.url} onChange={(v) => patch((d) => { d.bookshelf[i].url = v; })} />
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* CHAPTERS */}
          {tab === "chapters" && (
            <div className="panel-card">
              <h3>
                <span>About Me Storybook Chapters ({doc.chapters.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    const num = String(d.chapters.length + 1).padStart(2, "0");
                    d.chapters.push({ id: uid("ch"), number: num, title: "New Chapter", body: "Write your story here.", caption: "", motif: "spark" });
                  })}
                >
                  <Plus size={14} /> Add Chapter
                </button>
              </h3>
              <div className="item-list">
                {doc.chapters.map((ch, i) => (
                  <ItemCard
                    key={ch.id}
                    title={`${ch.number} · ${ch.title}`}
                    onUp={() => patch((d) => { d.chapters = moveItem(d.chapters, i, -1); })}
                    onDown={() => patch((d) => { d.chapters = moveItem(d.chapters, i, 1); })}
                    onDelete={() => patch((d) => { d.chapters.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Chapter #" value={ch.number} onChange={(v) => patch((d) => { d.chapters[i].number = v; })} />
                      <div className="field">
                        <label>Illustration Motif</label>
                        <select value={ch.motif} onChange={(e) => patch((d) => { d.chapters[i].motif = e.target.value; })}>
                          <option value="spark">Spark</option>
                          <option value="grid">Grid</option>
                          <option value="orbit">Orbit</option>
                          <option value="moon">Moon</option>
                          <option value="compass">Compass</option>
                        </select>
                      </div>
                      <Field label="Title" value={ch.title} onChange={(v) => patch((d) => { d.chapters[i].title = v; })} />
                      <Field label="Caption" value={ch.caption} onChange={(v) => patch((d) => { d.chapters[i].caption = v; })} />
                      <Field full area label="Body" value={ch.body} onChange={(v) => patch((d) => { d.chapters[i].body = v; })} />
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* KIND WORDS */}
          {tab === "kindWords" && (
            <div className="panel-card">
              <h3>
                <span>Kind Words Envelopes ({doc.kindWords.length})</span>
                <button
                  className="btn primary sm"
                  onClick={() => patch((d) => {
                    d.kindWords.push({ id: uid("kw"), seal: "★", name: "Colleague Name", role: "Role · Company", quote: "Write testimonial quote here." });
                  })}
                >
                  <Plus size={14} /> Add Letter
                </button>
              </h3>
              <div className="item-list">
                {doc.kindWords.map((kw, i) => (
                  <ItemCard
                    key={kw.id}
                    title={kw.name}
                    onUp={() => patch((d) => { d.kindWords = moveItem(d.kindWords, i, -1); })}
                    onDown={() => patch((d) => { d.kindWords = moveItem(d.kindWords, i, 1); })}
                    onDelete={() => patch((d) => { d.kindWords.splice(i, 1); })}
                  >
                    <div className="form-grid">
                      <Field label="Sender Name" value={kw.name} onChange={(v) => patch((d) => { d.kindWords[i].name = v; })} />
                      <Field label="Seal Initial" value={kw.seal} onChange={(v) => patch((d) => { d.kindWords[i].seal = v.slice(0, 2); })} />
                      <Field full label="Role / Company" value={kw.role} onChange={(v) => patch((d) => { d.kindWords[i].role = v; })} />
                      <Field full area label="Quote" value={kw.quote} onChange={(v) => patch((d) => { d.kindWords[i].quote = v; })} />
                    </div>
                  </ItemCard>
                ))}
              </div>
            </div>
          )}

          {/* CONSOLE & LINKS */}
          {tab === "socialLinks" && (
            <>
              <div className="panel-card">
                <h3>Handheld Console Settings</h3>
                <div className="form-grid">
                  <Field label="Console Brand" value={doc.console.brand} onChange={(v) => patch((d) => { d.console.brand = v; })} />
                  <Field label="Screen Title" value={doc.console.screenTitle} onChange={(v) => patch((d) => { d.console.screenTitle = v; })} />
                  <Field label="Section Heading" value={doc.console.heading} onChange={(v) => patch((d) => { d.console.heading = v; })} />
                  <Field label="Subtext" value={doc.console.sub} onChange={(v) => patch((d) => { d.console.sub = v; })} />
                </div>
              </div>

              <div className="panel-card">
                <h3>
                  <span>Social Links ({doc.socialLinks.length})</span>
                  <button
                    className="btn primary sm"
                    onClick={() => patch((d) => {
                      d.socialLinks.push({ id: uid("sl"), label: "New Link", handle: "@handle", url: "https://example.com", icon: "globe" });
                    })}
                  >
                    <Plus size={14} /> Add Link
                  </button>
                </h3>
                <div className="item-list">
                  {doc.socialLinks.map((sl, i) => (
                    <ItemCard
                      key={sl.id}
                      title={sl.label}
                      onUp={() => patch((d) => { d.socialLinks = moveItem(d.socialLinks, i, -1); })}
                      onDown={() => patch((d) => { d.socialLinks = moveItem(d.socialLinks, i, 1); })}
                      onDelete={() => patch((d) => { d.socialLinks.splice(i, 1); })}
                    >
                      <div className="form-grid">
                        <Field label="Label" value={sl.label} onChange={(v) => patch((d) => { d.socialLinks[i].label = v; })} />
                        <div className="field">
                          <label>Icon</label>
                          <select value={sl.icon} onChange={(e) => patch((d) => { d.socialLinks[i].icon = e.target.value; })}>
                            <option value="linkedin">LinkedIn</option>
                            <option value="twitter">X / Twitter</option>
                            <option value="github">GitHub</option>
                            <option value="mail">Email</option>
                            <option value="globe">Website / Globe</option>
                          </select>
                        </div>
                        <Field label="Display Handle" value={sl.handle} onChange={(v) => patch((d) => { d.socialLinks[i].handle = v; })} />
                        <Field label="URL" value={sl.url} onChange={(v) => patch((d) => { d.socialLinks[i].url = v; })} />
                      </div>
                    </ItemCard>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {toast && <div className={`toast ${toast.isErr ? "err" : ""}`}>{toast.msg}</div>}
    </div>
  );
}

function Field({ label, value, onChange, full, area, type = "text" }) {
  const id = `field-${String(label || "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className={`field ${full ? "full" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {area ? (
        <textarea id={id} name={id} value={value || ""} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} name={id} type={type} value={value || ""} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

function ItemCard({ title, onUp, onDown, onDelete, children }) {
  return (
    <div className="item-card">
      <div className="item-head">
        <strong>{title}</strong>
        <div className="item-tools">
          <button className="btn sm" onClick={onUp} title="Move up"><ArrowUp size={13} /></button>
          <button className="btn sm" onClick={onDown} title="Move down"><ArrowDown size={13} /></button>
          <button className="btn danger sm" onClick={onDelete} title="Delete"><Trash2 size={13} /></button>
        </div>
      </div>
      {children}
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Folder,
  Globe,
  Github,
  Linkedin,
  Lightbulb,
  Mail,
  Settings,
  Twitter,
  X,
} from "lucide-react";
import BedroomCanvas from "./components/BedroomCanvas.jsx";
import LinkQuestGame from "./components/LinkQuestGame.jsx";
import StoryBookModal from "./components/StoryBookModal.jsx";

const SECTIONS = [
  { id: "welcome", label: "Welcome" },
  { id: "work", label: "Work" },
  { id: "experience", label: "Experience" },
  { id: "beyond", label: "Beyond work" },
  { id: "bookshelf", label: "Bookshelf" },
  { id: "about", label: "About me" },
  { id: "kindWords", label: "Kind words" },
  { id: "sayHi", label: "Say hi" },
];

function SocialIcon({ name, size = 16 }) {
  if (name === "linkedin") return <Linkedin size={size} />;
  if (name === "twitter") return <Twitter size={size} />;
  if (name === "github") return <Github size={size} />;
  if (name === "mail") return <Mail size={size} />;
  return <Globe size={size} />;
}

function ChapterMotif({ motif }) {
  return (
    <svg viewBox="0 0 120 120" className="chapter-motif" aria-hidden="true">
      {motif === "orbit" ? (
        <>
          <circle cx="60" cy="60" r="22" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(-18 60 60)" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="96" cy="40" r="4" fill="currentColor" />
        </>
      ) : motif === "moon" ? (
        <>
          <path d="M72 22A38 38 0 1 0 98 78A30 30 0 1 1 72 22Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="42" cy="34" r="2" fill="currentColor" />
          <circle cx="88" cy="34" r="2.5" fill="currentColor" />
        </>
      ) : motif === "grid" ? (
        <>
          <rect x="24" y="24" width="72" height="72" rx="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <line x1="24" y1="48" x2="96" y2="48" stroke="currentColor" strokeWidth="1.2" />
          <line x1="24" y1="72" x2="96" y2="72" stroke="currentColor" strokeWidth="1.2" />
          <line x1="48" y1="24" x2="48" y2="96" stroke="currentColor" strokeWidth="1.2" />
          <line x1="72" y1="24" x2="72" y2="96" stroke="currentColor" strokeWidth="1.2" />
        </>
      ) : motif === "compass" ? (
        <>
          <circle cx="60" cy="60" r="40" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <polygon points="60,26 68,60 60,94 52,60" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="60" cy="60" r="4" fill="currentColor" />
        </>
      ) : (
        <>
          <path d="M60 18 L66 54 L102 60 L66 66 L60 102 L54 66 L18 60 L54 54 Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="60" cy="60" r="6" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export default function App() {
  const [content, setContent] = useState(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [lampOn, setLampOn] = useState(true);
  const [liveStatus, setLiveStatus] = useState("connecting");
  const [activeFolder, setActiveFolder] = useState("desktop"); // desktop | caseStudies | vibeCoded
  const [vibeIdx, setVibeIdx] = useState(0);
  const [modal, setModal] = useState(null); // { type, item }
  const [chapterIdx, setChapterIdx] = useState(0);
  const [clockText, setClockText] = useState("");
  const wheelLock = useRef(false);

  const activeSection = SECTIONS[activeIdx].id;
  const isLocalDev =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  // Fetch initial content (live API on localhost, baked /content.json snapshot on static deploys)
  useEffect(() => {
    let mounted = true;
    async function load() {
      const urls = isLocalDev ? ["/api/content", "/content.json"] : ["/content.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const ct = res.headers.get("content-type") || "";
          if (!ct.includes("json")) continue;
          const data = await res.json();
          if (!mounted) return;
          setContent(data);
          setLampOn(data?.profile?.lampDefaultOn ?? true);
          if (data?.profile?.pageTitle) document.title = data.profile.pageTitle;
          if (url === "/content.json" && !isLocalDev) setLiveStatus("published");
          return;
        } catch {
          // Try next fallback URL
        }
      }
      if (mounted) setLiveStatus("offline");
    }
    load();

    if (!isLocalDev) {
      return () => {
        mounted = false;
      };
    }

    const es = new EventSource("/api/events");
    es.addEventListener("connected", () => setLiveStatus("live"));
    es.addEventListener("content_updated", () => {
      setLiveStatus("synced");
      load();
      setTimeout(() => setLiveStatus("live"), 1800);
    });
    es.onerror = () => setLiveStatus("offline");

    return () => {
      mounted = false;
      es.close();
    };
  }, [isLocalDev]);

  // Clock for Monitor OS
  useEffect(() => {
    function tick() {
      const now = new Date();
      setClockText(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    }
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);

  // Scroll wheel navigation across the 8 room stops (when no modal is open)
  useEffect(() => {
    function onWheel(e) {
      if (modal) return;
      if (Math.abs(e.deltaY) < 28 || wheelLock.current) return;
      wheelLock.current = true;
      setActiveIdx((cur) => {
        const next = e.deltaY > 0 ? cur + 1 : cur - 1;
        return Math.max(0, Math.min(SECTIONS.length - 1, next));
      });
      setTimeout(() => {
        wheelLock.current = false;
      }, 1050);
    }
    function onKey(e) {
      if (e.key === "Escape" && modal) {
        setModal(null);
        return;
      }
      if (modal || activeSection === "sayHi") return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        setActiveIdx((c) => Math.min(SECTIONS.length - 1, c + 1));
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        setActiveIdx((c) => Math.max(0, c - 1));
      }
    }
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [modal, activeSection]);

  function goToSection(id) {
    const idx = SECTIONS.findIndex((s) => s.id === id);
    if (idx >= 0) setActiveIdx(idx);
  }

  function handleHotspot(kind) {
    if (kind === "lamp") {
      setLampOn((prev) => !prev);
      return;
    }
    if (kind === "monitor") goToSection("work");
    else if (kind === "poster") {
      goToSection("experience");
      setModal({ type: "experience" });
    } else if (kind === "corkboard") {
      goToSection("beyond");
    } else if (kind === "bookshelf") {
      goToSection("bookshelf");
    } else if (typeof kind === "string" && kind.startsWith("shelfBook:")) {
      const n = Number(kind.split(":")[1]) || 0;
      goToSection("bookshelf");
      setModal({ type: "shelfBook", index: n });
    } else if (kind === "aboutBook") {
      goToSection("about");
      setModal({ type: "book" });
    } else if (kind === "letters") {
      goToSection("kindWords");
    } else if (kind === "console") {
      goToSection("sayHi");
    }
  }

  const profile = content?.profile || {};
  const caseStudies = content?.caseStudies || [];
  const vibeProjects = content?.vibeProjects || [];
  const experience = content?.experience || [];
  const beyondWork = content?.beyondWork || [];
  const bookshelf = content?.bookshelf || [];
  const chapters = content?.chapters || [];
  const kindWords = content?.kindWords || [];
  const socialLinks = content?.socialLinks || [];
  const monitor = content?.monitor || {};
  const consoleCfg = content?.console || {};

  const safeVibeIdx = vibeProjects.length ? vibeIdx % vibeProjects.length : 0;
  const safeChapter = chapters[chapterIdx % Math.max(1, chapters.length)];

  const accentStyle = useMemo(
    () => ({
      "--accent": profile.accentColor || "#ff7a3d",
      "--accent2": profile.secondaryColor || "#38bdf8",
    }),
    [profile.accentColor, profile.secondaryColor]
  );

  return (
    <div className="app-root" style={accentStyle}>
      {/* Live 3D Bedroom Canvas (Blender GLB + Three.js + Bloodshot wallpaper on 3D curved screen) */}
      <BedroomCanvas
        activeSection={activeSection}
        lampOn={lampOn}
        wallpaperUrl={monitor.wallpaperUrl || "/assets/monitor-wallpaper.png"}
        onHotspot={handleHotspot}
      />

      {/* Ambient radial vignette */}
      <div className="scene-vignette" />

      {/* Top Bar: Sync indicator + Admin shortcut (local only) + Resume pill */}
      <header className="top-bar">
        {isLocalDev ? (
          <div className={`sync-pill ${liveStatus}`}>
            <span className="sync-dot" />
            {liveStatus === "synced" ? "Updated live!" : liveStatus === "live" ? "Live CMS" : "Connecting"}
          </div>
        ) : (
          <div />
        )}
        <div className="top-actions">
          {isLocalDev && (
            <a className="admin-link-pill" href="http://localhost:5174" target="_blank" rel="noreferrer" title="Open Admin Panel">
              <Settings size={14} />
              <span>Admin</span>
            </a>
          )}
          {profile.resumeUrl && (
            <a className="resume-pill" href={profile.resumeUrl} target="_blank" rel="noreferrer">
              {profile.resumeLabel || "Download résumé"}
              <ArrowUpRight size={15} />
            </a>
          )}
        </div>
      </header>

      {/* Right-edge Liquid Glass Vertical Navigation with Sliding Pill */}
      <nav className="dot-nav liquid-sidebar" aria-label="Room sections">
        <span
          className="liquid-active-thumb"
          style={{ transform: `translate3d(0, ${activeIdx * 24}px, 0)` }}
          aria-hidden="true"
        />
        {SECTIONS.map((s, idx) => (
          <button
            key={s.id}
            className={`dot-btn ${idx === activeIdx ? "active" : ""}`}
            onClick={() => {
              setModal(null);
              setActiveIdx(idx);
            }}
            aria-label={s.label}
          >
            <span className="dot-tooltip">{s.label}</span>
            <span className="dot-pip" />
          </button>
        ))}
      </nav>

      {/* ===========================
          SECTION 1: WELCOME
         =========================== */}
      {activeSection === "welcome" && content && (
        <section className="overlay welcome-overlay">
          <div className="welcome-eyebrow">{profile.eyebrow}</div>
          <div className="figma-name-box">
            <h1 className="welcome-title">{profile.name}</h1>
            <span className="name-corner tl" />
            <span className="name-corner tr" />
            <span className="name-corner bl" />
            <span className="name-corner br" />
            <span className="cursor-pointer-blue" aria-hidden="true" />
          </div>

          <div className="figma-box-wrap">
            <span className="cursor-badge left">
              <span className="cursor-pointer-orange" aria-hidden="true" />
              {profile.badgeLeft}
            </span>
            <div className="figma-select-box">
              <span className="handle tl" />
              <span className="handle tr" />
              <span className="handle bl" />
              <span className="handle br" />
              {profile.role}
            </div>
            <span className="cursor-badge right">
              {profile.badgeRight}
            </span>
          </div>

          <p className="welcome-intro">
            {profile.introBefore} <span className="inline-pill">{profile.introPill1}</span>
            {profile.introMid} <span className="inline-pill alt">{profile.introPill2}</span>{" "}
            {profile.introAfter}
          </p>

          <button className="scroll-prompt" onClick={() => setActiveIdx(1)}>
            <span>{(profile.scrollPrompt || "SCROLL TO EXPLORE").replace(/\s*[↓▼]+\s*$/g, "")}</span>
            <ArrowDown size={14} />
          </button>
        </section>
      )}

      {/* ===========================
          SECTION 2: WORK (Monitor OS — Clean Two-Folder Desktop)
         =========================== */}
      {activeSection === "work" && content && (
        <section className="overlay center-overlay">
          <div className="monitor-os-frame">
            <div
              className="monitor-os-wallpaper iridescent-os"
              style={{
                backgroundImage: `linear-gradient(125deg, rgba(169,214,255,0.88) 0%, rgba(212,199,255,0.84) 48%, rgba(255,212,188,0.88) 100%), url(${monitor.wallpaperUrl || "/assets/monitor-wallpaper.png"})`,
              }}
            />
            <div className="monitor-os-bar clean-os-bar">
              <div className="os-left-cluster">
                {activeFolder !== "desktop" && (
                  <button className="os-back-btn" onClick={() => setActiveFolder("desktop")}>
                    <ChevronLeft size={14} /> Desktop
                  </button>
                )}
                <span className="os-brand">{profile.name || monitor.osLabel || "Harsh Mehrotra"}</span>
              </div>
              {activeFolder !== "desktop" && (
                <div className="os-tabs">
                  <button
                    className={activeFolder === "caseStudies" ? "active" : ""}
                    onClick={() => setActiveFolder("caseStudies")}
                  >
                    <Folder size={13} /> Case Studies ({caseStudies.length})
                  </button>
                  <button
                    className={activeFolder === "vibeCoded" ? "active" : ""}
                    onClick={() => setActiveFolder("vibeCoded")}
                  >
                    <Folder size={13} /> Vibe Coded ({vibeProjects.length})
                  </button>
                </div>
              )}
              <span className="os-clock">{clockText}</span>
            </div>

            <div className="monitor-os-body">
              {activeFolder === "desktop" ? (
                <div className="os-folder-stage">
                  {/* Case Studies Folder */}
                  <button className="os-folder-tile" onClick={() => setActiveFolder("caseStudies")}>
                    <div className="os-folder-cards">
                      {caseStudies.slice(0, 3).map((cs, ci) => (
                        <div
                          key={cs.id}
                          className={`os-peek-card c${ci}`}
                          style={
                            cs.imageUrl
                              ? { backgroundImage: `url(${cs.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                              : { background: cs.coverColor || "linear-gradient(135deg,#2563eb,#60a5fa)" }
                          }
                        >
                          <span>{cs.title.split(" ")[0]}</span>
                        </div>
                      ))}
                    </div>
                    <div className="os-folder-front">
                      <span className="os-folder-count">{caseStudies.length}</span>
                      <span className="os-folder-pill design">Design <i /></span>
                    </div>
                    <h3>{monitor.caseStudiesTitle || "Case Studies"}</h3>
                    <p>{caseStudies.length} projects · Product design</p>
                  </button>

                  {/* Vibe Coded Folder */}
                  <button className="os-folder-tile" onClick={() => setActiveFolder("vibeCoded")}>
                    <div className="os-folder-cards">
                      {vibeProjects.slice(0, 3).map((vp, vi) => (
                        <div
                          key={vp.id}
                          className={`os-peek-card c${vi}`}
                          style={
                            vp.imageUrl
                              ? { backgroundImage: `url(${vp.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                              : { background: vp.coverColor || "linear-gradient(135deg,#10b981,#38bdf8)" }
                          }
                        >
                          <span>{vp.title.split(" ")[0]}</span>
                        </div>
                      ))}
                    </div>
                    <div className="os-folder-front">
                      <span className="os-folder-count">{vibeProjects.length}</span>
                      <span className="os-folder-pill live">Live <i /></span>
                    </div>
                    <h3>{monitor.vibeCodedTitle || "Vibe Coded"}</h3>
                    <p>{vibeProjects.length} projects · Design + code</p>
                  </button>
                </div>
              ) : activeFolder === "caseStudies" ? (
                <div className="cs-grid">
                  {caseStudies.map((cs) => (
                    <article
                      key={cs.id}
                      className="cs-card"
                      onClick={() => {
                        if (cs.linkType === "external" && cs.url) {
                          window.open(cs.url, "_blank", "noreferrer");
                        } else {
                          setModal({ type: "caseStudy", item: cs });
                        }
                      }}
                    >
                      <div
                        className="cs-cover"
                        style={
                          cs.imageUrl
                            ? { backgroundImage: `url(${cs.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                            : { background: cs.coverColor || "linear-gradient(135deg,#2d2658,#e88d67)" }
                        }
                      >
                        <span className="cs-tag">{cs.tag}</span>
                        <span className="cs-year">{cs.year}</span>
                      </div>
                      <div className="cs-info">
                        <h3>{cs.title}</h3>
                        <p>{cs.subtitle}</p>
                        <span className="cs-open">
                          {cs.linkType === "external" && cs.url ? "Open link" : "Read case study"}
                          <ArrowUpRight size={14} />
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="vibe-carousel-wrap">
                  <button
                    className="carousel-arrow"
                    onClick={() => setVibeIdx((i) => (i - 1 + vibeProjects.length) % Math.max(1, vibeProjects.length))}
                    aria-label="Previous project"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div className="vibe-fan">
                    {vibeProjects.map((vp, i) => {
                      const diff = i - safeVibeIdx;
                      const wrapped =
                        diff > vibeProjects.length / 2
                          ? diff - vibeProjects.length
                          : diff < -vibeProjects.length / 2
                          ? diff + vibeProjects.length
                          : diff;
                      const visible = Math.abs(wrapped) <= 2;
                      if (!visible) return null;
                      return (
                        <div
                          key={vp.id}
                          className={`vibe-card ${wrapped === 0 ? "center" : ""}`}
                          style={{
                            transform: `translateX(${wrapped * 178}px) scale(${wrapped === 0 ? 1 : 0.84 - Math.abs(wrapped) * 0.08}) rotate(${wrapped * 5}deg)`,
                            zIndex: wrapped === 0 ? 30 : 12 - Math.abs(wrapped) * 3,
                            opacity: Math.abs(wrapped) === 2 ? 0.55 : wrapped === 0 ? 1 : 0.92,
                          }}
                          onClick={() => {
                            if (wrapped === 0 && vp.url) window.open(vp.url, "_blank", "noreferrer");
                            else setVibeIdx(i);
                          }}
                        >
                          <div
                            className="vibe-thumb"
                            style={
                              vp.imageUrl
                                ? { backgroundImage: `url(${vp.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                                : { background: vp.coverColor || "linear-gradient(135deg,#272255,#e88b5a)" }
                            }
                          >
                            <span className="vibe-year">{vp.year}</span>
                          </div>
                          <div className="vibe-meta">
                            <h4>{vp.title}</h4>
                            <p>{vp.tagline}</p>
                            <div className="vibe-footer">
                              <span>{vp.tech}</span>
                              {vp.url && (
                                <a href={vp.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                                  Visit <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    className="carousel-arrow"
                    onClick={() => setVibeIdx((i) => (i + 1) % Math.max(1, vibeProjects.length))}
                    aria-label="Next project"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="section-chip bottom-left">
            <div className="chip-eyebrow">WORK · CURVED MONITOR</div>
            <h2>{activeFolder === "desktop" ? "My Work" : activeFolder === "caseStudies" ? monitor.caseStudiesTitle : monitor.vibeCodedTitle}</h2>
            <p>{activeFolder === "desktop" ? "Click a folder on the monitor desktop to explore." : activeFolder === "caseStudies" ? monitor.caseStudiesSubtitle : monitor.vibeCodedSubtitle}</p>
          </div>
        </section>
      )}

      {/* ===========================
          SECTION 3: EXPERIENCE
         =========================== */}
      {activeSection === "experience" && content && (
        <section className="overlay corner-overlay">
          <button
            type="button"
            className="poster-click-pill"
            onClick={() => setModal({ type: "experience" })}
          >
            <span className="pill-dot" />
            Click to read
          </button>
          <div className="section-chip bottom-left">
            <div className="chip-eyebrow">EXPERIENCE · WALL POSTER</div>
            <h2>{content.experienceHeading}</h2>
            <p>{content.experienceSub}</p>
            <button className="chip-cta" onClick={() => setModal({ type: "experience" })}>
              Inspect timeline poster <ArrowUpRight size={14} />
            </button>
          </div>
        </section>
      )}

      {/* ===========================
          SECTION 4: BEYOND WORK (Corkboard)
         =========================== */}
      {activeSection === "beyond" && content && (
        <section className="overlay center-overlay">
          <div className="corkboard-modal-card">
            <div className="cork-grid">
              {beyondWork.map((note) => (
                <button
                  key={note.id}
                  className="sticky-note"
                  style={{ background: note.color, transform: `rotate(${note.rotate || 0}deg)` }}
                  onClick={() => setModal({ type: "note", item: note })}
                >
                  <span className="sticky-pin" />
                  <span className="sticky-tag">{note.tag}</span>
                  <h3>{note.title}</h3>
                  <p>{note.body}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="section-chip bottom-left">
            <div className="chip-eyebrow">BEYOND WORK · CORKBOARD</div>
            <h2>{content.beyondHeading}</h2>
            <p>{content.beyondSub}</p>
          </div>
        </section>
      )}

      {/* ===========================
          SECTION 5: BOOKSHELF
         =========================== */}
      {activeSection === "bookshelf" && content && (
        <section className="overlay corner-overlay">
          <div className="shelf-dock">
            <button className="lamp-toggle-btn" onClick={() => setLampOn((v) => !v)}>
              <Lightbulb size={16} />
              <span>Standing lamp: {lampOn ? "On (Switch off)" : "Off (Switch on)"}</span>
            </button>
            <div className="spine-row">
              {bookshelf.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  className="book-spine"
                  style={{ background: b.color }}
                  title={b.title || b.label}
                  onClick={() => setModal({ type: "shelfBook", index: idx })}
                >
                  <span>{b.label}</span>
                </button>
              ))}
              <button type="button" className="book-spine about-highlight" onClick={() => { setActiveIdx(5); setModal({ type: "book" }); }}>
                <span>ABOUT ME</span>
              </button>
            </div>
          </div>

          <div className="section-chip bottom-left">
            <div className="chip-eyebrow">BOOKSHELF</div>
            <h2>{content.bookshelfHeading}</h2>
            <p>{content.bookshelfSub}</p>
            <button className="chip-cta" onClick={() => { setActiveIdx(5); setModal({ type: "book" }); }}>
              <BookOpen size={14} /> Open About Me book
            </button>
          </div>
        </section>
      )}

      {/* ===========================
          SECTION 6: ABOUT ME (3D Flipping Hardcover Storybook)
         =========================== */}
      {activeSection === "about" && content && (
        <StoryBookModal
          chapters={chapters}
          chapterIdx={chapterIdx}
          setChapterIdx={setChapterIdx}
          ownerName={profile.name || "Harsh Mehrotra"}
          onClose={() => setActiveIdx(0)}
        />
      )}

      {/* ===========================
          SECTION 7: KIND WORDS (Envelopes)
         =========================== */}
      {activeSection === "kindWords" && content && (
        <section className="overlay center-overlay">
          <div className="envelopes-fan">
            {kindWords.map((kw, i) => {
              const offset = i - (kindWords.length - 1) / 2;
              return (
                <button
                  key={kw.id}
                  className="envelope-card"
                  style={{ transform: `rotate(${offset * 6}deg) translateY(${Math.abs(offset) * 14}px)` }}
                  onClick={() => setModal({ type: "letter", item: kw })}
                >
                  <div className="env-flap" />
                  <span className="wax-seal">{kw.seal || kw.name?.[0] || "★"}</span>
                  <div className="env-name">{kw.name}</div>
                  <div className="env-role">{kw.role}</div>
                </button>
              );
            })}
          </div>
          <div className="section-chip bottom-left">
            <div className="chip-eyebrow">KIND WORDS · DESK LETTERS</div>
            <h2>{content.kindWordsHeading}</h2>
            <p>{content.kindWordsSub}</p>
          </div>
        </section>
      )}

      {/* ===========================
          SECTION 8: SAY HI (Console + Socials)
         =========================== */}
      {activeSection === "sayHi" && content && (
        <section className="overlay center-overlay say-hi-layout">
          <div className="socials-card how-to-play-card">
            <div className="chip-eyebrow">Say hi</div>
            <h2>{consoleCfg.heading || "Find me online"}</h2>
            <p>{consoleCfg.sub || "My social links live in this little console."}</p>
            <div className="htp-label">How to play</div>
            <ol className="htp-steps">
              <li><span>1</span>Click <strong>START GAME</strong>, or press Enter</li>
              <li><span>2</span>Walk around with the arrow keys or D-pad</li>
              <li><span>3</span>Walk up to a house to see a link, then press <strong>OPEN</strong></li>
            </ol>
            <div className="htp-label">Or reach me directly</div>
            <div className="direct-link-pills">
              {socialLinks.map((sl) => (
                <a key={sl.id} className="direct-pill" href={sl.url} target="_blank" rel="noreferrer">
                  <SocialIcon name={sl.icon} size={13} />
                  <strong>{sl.label}</strong>
                  <span>{sl.handle}</span>
                </a>
              ))}
            </div>
          </div>
          <LinkQuestGame
            links={socialLinks}
            ownerName={profile.name || "HARSH MEHROTRA"}
            brand={consoleCfg.brand || "PIXEL · LINK"}
            screenTitle={consoleCfg.screenTitle || "LINK QUEST"}
          />
        </section>
      )}

      {/* ===========================
          MODALS (Poster, Case Study, Letter, Note, Shelf Book)
         =========================== */}
      {modal && modal.type !== "book" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal-inner" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setModal(null)}
              aria-label="Close and return to the room"
            >
              <X size={18} />
            </button>

            {modal.type === "experience" && (
              <div className="paper-poster">
                <div className="poster-eyebrow">{content.experiencePosterEyebrow}</div>
                <h2>{content.experienceHeading}</h2>
                <p className="poster-quote">“{content.experiencePosterQuote}”</p>
                <div className="timeline-list">
                  {experience.map((exp) => (
                    <div key={exp.id} className="timeline-row">
                      <span className="timeline-pin" />
                      <div className="timeline-meta">
                        <span className="t-year">{exp.year}</span>
                        {exp.badge && <span className="t-badge">{exp.badge}</span>}
                        <span className="t-disc">{exp.discipline}</span>
                      </div>
                      <div className="timeline-body">
                        <h3>{exp.company} — {exp.role}</h3>
                        <div className="t-sub">{exp.period} · {exp.location}</div>
                        <p>{exp.summary}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="poster-progression">{content.experienceProgression}</div>
              </div>
            )}

            {modal.type === "caseStudy" && modal.item && (
              <div className="case-dialog">
                <div
                  className="case-hero"
                  style={
                    modal.item.imageUrl
                      ? { backgroundImage: `url(${modal.item.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                      : { background: modal.item.coverColor }
                  }
                >
                  <span className="cs-tag">{modal.item.tag} · {modal.item.year}</span>
                  <h2>{modal.item.title}</h2>
                  <p>{modal.item.subtitle}</p>
                </div>
                <div className="case-body">
                  <div className="case-stats">
                    <div><span>Role</span><strong>{modal.item.role}</strong></div>
                    <div><span>Duration</span><strong>{modal.item.duration}</strong></div>
                  </div>
                  <h4>Overview</h4>
                  <p>{modal.item.summary}</p>
                  <h4>The Problem</h4>
                  <p>{modal.item.problem}</p>
                  <h4>The Solution</h4>
                  <p>{modal.item.solution}</p>
                  <h4>Impact</h4>
                  <p>{modal.item.impact}</p>
                  {modal.item.url && (
                    <a className="resume-pill" href={modal.item.url} target="_blank" rel="noreferrer">
                      Open Full Deck <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </div>
            )}

            {modal.type === "letter" && modal.item && (
              <div className="letter-modal">
                <div className="letter-wax">{modal.item.seal || "★"}</div>
                <p className="letter-quote">“{modal.item.quote}”</p>
                <div className="letter-sig">
                  <strong>{modal.item.name}</strong>
                  <span>{modal.item.role}</span>
                </div>
              </div>
            )}

            {modal.type === "note" && modal.item && (
              <div className="note-zoom" style={{ background: modal.item.color }}>
                <span className="sticky-pin" />
                <span className="sticky-tag">{modal.item.tag}</span>
                <h2>{modal.item.title}</h2>
                <p>{modal.item.body}</p>
              </div>
            )}

            {modal.type === "shelfBook" && bookshelf.length > 0 && (() => {
              const curIdx = ((modal.index ?? 0) % bookshelf.length + bookshelf.length) % bookshelf.length;
              const book = bookshelf[curIdx];
              return (
                <div className="storybook-spread modal-book shelf-book-modal" style={{ borderColor: book.color }}>
                  <div className="book-spine-gutter" />
                  <div className="book-page left">
                    <div className="book-chapter-label" style={{ color: "#6b4c42" }}>
                      <span className="shelf-book-chip" style={{ background: book.color }}>{book.label}</span>
                      <span>BOOK {String(curIdx + 1).padStart(2, "0")} / {String(bookshelf.length).padStart(2, "0")}</span>
                    </div>
                    <h2 className="book-title">{book.title || book.label}</h2>
                    {book.author && <div className="shelf-book-author">by {book.author}</div>}
                    <p className="book-body drop-cap">
                      {book.note || "Add your favorite quote, key takeaway, or summary for this book in the Admin Panel."}
                    </p>
                    {book.url && (
                      <a className="shelf-book-link" href={book.url} target="_blank" rel="noreferrer">
                        Open link <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                  <div className="book-page right">
                    <div className="shelf-book-cover" style={{ background: book.color }}>
                      <span>{book.label}</span>
                    </div>
                    <div className="shelf-book-nav">
                      <button
                        type="button"
                        onClick={() => setModal({ type: "shelfBook", index: curIdx - 1 })}
                        aria-label="Previous book"
                      >
                        <ChevronLeft size={16} /> Prev
                      </button>
                      <button
                        type="button"
                        onClick={() => setModal({ type: "shelfBook", index: curIdx + 1 })}
                        aria-label="Next book"
                      >
                        Next <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

          </div>
        </div>
      )}

      {/* Standalone 3D Flipping About Me Storybook modal (no double backdrop/close) */}
      {modal?.type === "book" && safeChapter && (
        <StoryBookModal
          chapters={chapters}
          chapterIdx={chapterIdx}
          setChapterIdx={setChapterIdx}
          ownerName={profile.name || "Harsh Mehrotra"}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

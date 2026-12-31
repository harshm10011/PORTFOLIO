import React, { useEffect, useMemo, useRef, useState } from "react";

const COLS = 11;
const ROWS = 13;

// House slots arranged around the sandy crossroads beside the left blue river
const HOUSE_SLOTS = [
  { x: 4, y: 2, roof: "#eab308", door: "#5b3b1e", tag: "WEB" },
  { x: 8, y: 2, roof: "#27272a", door: "#475569", tag: "X" },
  { x: 4, y: 6, roof: "#2563eb", door: "#1e3a8a", tag: "IN" },
  { x: 8, y: 6, roof: "#ec4899", door: "#831843", tag: "GH" },
  { x: 4, y: 10, roof: "#10b981", door: "#065f46", tag: "MAIL" },
];

function shortTag(link, fallback) {
  const s = (link?.icon || link?.label || fallback).toLowerCase();
  if (s.includes("linkedin")) return "in";
  if (s.includes("twitter") || s === "x") return "𝕏";
  if (s.includes("github")) return "GH";
  if (s.includes("mail")) return "✉";
  return "★";
}

// Gentle optional Web Audio chip beep (muted until toggled / user gesture)
function playBeep(freq, dur, on) {
  if (!on) return;
  try {
    const ctx = playBeep._ctx || (playBeep._ctx = new (window.AudioContext || window.webkitAudioContext)());
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.03, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {}
}

export default function LinkQuestGame({
  links = [],
  brand = "PIXEL · LINK",
  ownerName = "HARSH MEHROTRA",
  screenTitle = "LINK QUEST",
}) {
  const [screen, setScreen] = useState("splash"); // splash | playing | options
  const [musicOn, setMusicOn] = useState(true);
  const [player, setPlayer] = useState({ x: 6, y: 8 });
  const [visited, setVisited] = useState([]);
  const [score, setScore] = useState(0);
  const [hi, setHi] = useState(() => Number(localStorage.getItem("lq_hi") || 0));
  const [menuIdx, setMenuIdx] = useState(0);
  const activeHouseRef = useRef(null);

  const houses = useMemo(() => {
    const usable = links.slice(0, 5);
    return HOUSE_SLOTS.map((slot, i) => ({
      ...slot,
      id: usable[i]?.id || `house-${i}`,
      label: usable[i]?.label || ["Portfolio", "X", "LinkedIn", "GitHub", "Contact"][i],
      handle: usable[i]?.handle || "edit in admin panel",
      url: usable[i]?.url || "http://localhost:5174",
      badge: shortTag(usable[i], slot.tag),
    }));
  }, [links]);

  const nearbyHouse = useMemo(() => {
    return houses.find((h) => Math.abs(h.x - player.x) + Math.abs(h.y - player.y) <= 1.5) || null;
  }, [houses, player]);
  activeHouseRef.current = nearbyHouse;

  function openHouse(h) {
    if (!h) return;
    playBeep(660, 0.12, musicOn);
    if (!visited.includes(h.id)) {
      const nextVis = [...visited, h.id];
      const nextScore = score + 200;
      setVisited(nextVis);
      setScore(nextScore);
      if (nextScore > hi) {
        setHi(nextScore);
        localStorage.setItem("lq_hi", String(nextScore));
      }
    }
    window.open(h.url, "_blank", "noreferrer");
  }

  function isBlocked(nx, ny) {
    if (nx <= 1 || nx >= COLS - 1 || ny < 1 || ny >= ROWS - 1) return true; // river + tree borders
    return false;
  }

  function move(dx, dy) {
    if (screen === "splash") {
      setMenuIdx((m) => (m + (dy > 0 ? 1 : dy < 0 ? -1 : 0) + 3) % 3);
      playBeep(380, 0.04, musicOn);
      return;
    }
    if (screen !== "playing") return;
    setPlayer((prev) => {
      const nx = prev.x + dx;
      const ny = prev.y + dy;
      if (isBlocked(nx, ny)) return prev;
      playBeep(280, 0.035, musicOn);
      return { x: nx, y: ny };
    });
  }

  function handleAction() {
    if (screen === "splash") {
      if (menuIdx === 0) {
        setScreen("playing");
        playBeep(520, 0.1, musicOn);
      } else if (menuIdx === 1) {
        setScreen("options");
      } else {
        setMusicOn((v) => !v);
      }
      return;
    }
    if (screen === "options") {
      setScreen("playing");
      return;
    }
    if (activeHouseRef.current) {
      openHouse(activeHouseRef.current);
    }
  }

  useEffect(() => {
    function onKey(e) {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); move(-1, 0); }
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); move(1, 0); }
      else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { e.preventDefault(); move(0, -1); }
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { e.preventDefault(); move(0, 1); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleAction(); }
      else if (e.key === "Escape" && screen !== "splash") setScreen("splash");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toggleStart() {
    if (screen === "playing") {
      setScreen("splash");
      playBeep(360, 0.06, musicOn);
    } else {
      setScreen("playing");
      playBeep(520, 0.1, musicOn);
    }
  }

  // Tile classification matching the sunlit pixel village reference
  function tileKind(x, y) {
    if (x <= 1) return "water";
    if (x === COLS - 1 || y === 0 || y === ROWS - 1) return "tree";
    if (x === 6 && y >= 1 && y <= 11) return "path";
    if (y === 3 && x >= 4 && x <= 8) return "path";
    if (y === 7 && x >= 4 && x <= 8) return "path";
    if (y === 11 && x >= 4 && x <= 6) return "path";
    return "grass";
  }

  return (
    <div className="gb-shell">
      {/* Top bezel strip */}
      <div className="gb-top-row">
        <div className="gb-power">
          <span className="gb-led" />
          <span>POWER</span>
        </div>
        <span className="gb-brand">{brand}</span>
      </div>

      {/* Sharp bright pixel screen */}
      <div className="gb-bezel">
        <div className="gb-screen">
          {screen === "splash" && (
            <div className="lq-splash">
              <div className="lq-cloud c1" />
              <div className="lq-cloud c2" />
              <div className="lq-presenter">{ownerName.toUpperCase()} PRESENTS</div>
              <div className="lq-pill-tag">LINK ADVENTURE</div>
              <div className="lq-logo">
                {screenTitle.split(" ").map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </div>
              <div className="lq-url">{links[0]?.handle || "PORTFOLIO · STUDIO"}</div>
              <div className="lq-menu">
                <button className={menuIdx === 0 ? "active" : ""} onClick={() => { setScreen("playing"); playBeep(520, 0.1, musicOn); }}>
                  START GAME
                </button>
                <button className={menuIdx === 1 ? "active" : ""} onClick={() => setScreen("options")}>
                  OPTIONS
                </button>
                <button className={menuIdx === 2 ? "active" : ""} onClick={() => setMusicOn((m) => !m)}>
                  SOUND: {musicOn ? "ON" : "OFF"}
                </button>
              </div>
              <div className="lq-meadow">
                <span className="lq-shroom" />
                <span className="lq-flower" />
                <span className="lq-shroom" />
                <span className="lq-flower" />
                <span className="lq-shroom" />
              </div>
            </div>
          )}

          {screen === "options" && (
            <div className="lq-options">
              <div className="lq-opt-title">OPTIONS</div>
              <button onClick={() => setMusicOn((m) => !m)}>
                SOUND FX: {musicOn ? "ON" : "OFF"}
              </button>
              <button onClick={() => { setVisited([]); setScore(0); }}>
                CLEAR VISITED
              </button>
              <button className="lq-opt-back" onClick={() => setScreen("playing")}>
                BACK TO VILLAGE
              </button>
            </div>
          )}

          {screen === "playing" && (
            <div className="lq-village">
              {/* Top retro green HUD */}
              <div className="lq-hud">
                <div><span>SCORE</span><strong>{String(score).padStart(6, "0")}</strong></div>
                <div><span>VISITED</span><strong>{visited.length}/{houses.length}</strong></div>
                <div><span>HI</span><strong>{String(hi).padStart(6, "0")}</strong></div>
                <div className="lq-hud-icons">
                  <button onClick={() => setMusicOn((m) => !m)} title="Toggle Sound">{musicOn ? "♪" : "×"}</button>
                  <button onClick={() => setScreen("options")} title="Options">⚙</button>
                </div>
              </div>

              {/* Pixel RPG Tile Map */}
              <div className="lq-map-wrap">
                <div className="lq-map">
                  {Array.from({ length: ROWS }).map((_, y) =>
                    Array.from({ length: COLS }).map((__, x) => {
                      const kind = tileKind(x, y);
                      const isPlayer = player.x === x && player.y === y;
                      const isSign = x === 6 && y === 9;
                      return (
                        <div key={`${x}-${y}`} className={`lq-tile ${kind}`}>
                          {kind === "tree" && <span className="lq-tree-dot" />}
                          {kind === "water" && (x === 1 ? <span className="lq-wave" /> : null)}
                          {isSign && <span className="lq-sign">Stats</span>}
                          {isPlayer && <span className="lq-hero" />}
                        </div>
                      );
                    })
                  )}

                  {/* Interactive Pixel Houses overlaid cleanly at grid coordinates */}
                  {houses.map((h) => {
                    const isNear = nearbyHouse?.id === h.id;
                    const isDone = visited.includes(h.id);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        className={`lq-house ${isNear ? "near" : ""} ${isDone ? "done" : ""}`}
                        style={{
                          left: `${((h.x + 0.5) / COLS) * 100}%`,
                          top: `${((h.y + 0.5) / ROWS) * 100}%`,
                        }}
                        onClick={() => {
                          setPlayer({ x: h.x, y: h.y + 1 });
                          openHouse(h);
                        }}
                      >
                        {isNear && <span className="lq-pointer">▼</span>}
                        <span className="lq-roof" style={{ background: h.roof }} />
                        <span className="lq-wall">
                          <span className="lq-hlabel" style={{ background: h.roof }}>
                            <b>{h.badge}</b> {h.label}
                          </span>
                          <span className="lq-door" style={{ background: h.door }} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom retro link card when near a house */}
                {nearbyHouse && (
                  <div className="lq-card">
                    <span className="lq-card-icon" style={{ background: nearbyHouse.roof }}>
                      {nearbyHouse.badge}
                    </span>
                    <div className="lq-card-text">
                      <strong>{nearbyHouse.label}</strong>
                      <span>{nearbyHouse.handle}</span>
                    </div>
                    <button className="lq-open-btn" onClick={() => openHouse(nearbyHouse)}>
                      OPEN ⊙
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="gb-hint">
        {screen === "playing" ? "START = PAUSE · A = OPEN" : "PRESS START"}
      </div>

      {/* Tactile Game Boy controls */}
      <div className="gb-controls">
        <div className="gb-dpad">
          <button className="d-up" onClick={() => move(0, -1)} aria-label="Up">▲</button>
          <button className="d-left" onClick={() => move(-1, 0)} aria-label="Left">◀</button>
          <span className="d-mid" />
          <button className="d-right" onClick={() => move(1, 0)} aria-label="Right">▶</button>
          <button className="d-down" onClick={() => move(0, 1)} aria-label="Down">▼</button>
        </div>
        <div className="gb-select-start">
          <button onClick={() => setScreen(screen === "splash" ? "options" : "splash")}>
            <span />
            <label>SELECT</label>
          </button>
          <button onClick={toggleStart}>
            <span />
            <label>START</label>
          </button>
        </div>
        <div className="gb-ab">
          <button className="btn-b" onClick={() => setScreen("splash")}>B</button>
          <button className="btn-a" onClick={handleAction}>A</button>
        </div>
      </div>
    </div>
  );
}

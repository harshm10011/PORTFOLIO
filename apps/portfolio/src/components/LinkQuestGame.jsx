import React, { useEffect, useState } from "react";

const GRID_W = 9;
const GRID_H = 5;

export default function LinkQuestGame({ links = [], brand = "PIXEL · LINK", screenTitle = "LINK QUEST" }) {
  const [started, setStarted] = useState(false);
  const [player, setPlayer] = useState({ x: 1, y: 2 });
  const [stars, setStars] = useState([
    { x: 3, y: 1, idx: 0 },
    { x: 6, y: 1, idx: 1 },
    { x: 4, y: 3, idx: 2 },
    { x: 7, y: 3, idx: 3 },
  ]);
  const [collected, setCollected] = useState([]);
  const [status, setStatus] = useState("PRESS START");

  function move(dx, dy) {
    if (!started) {
      setStarted(true);
      setStatus("COLLECT STARS");
    }
    setPlayer((prev) => {
      const nx = Math.max(0, Math.min(GRID_W - 1, prev.x + dx));
      const ny = Math.max(0, Math.min(GRID_H - 1, prev.y + dy));
      const hit = stars.find((s) => s.x === nx && s.y === ny && !collected.includes(s.idx));
      if (hit) {
        const nextCol = [...collected, hit.idx];
        setCollected(nextCol);
        const link = links[hit.idx % Math.max(1, links.length)];
        setStatus(link ? `FOUND: ${link.label.toUpperCase()}` : "STAR!");
      }
      return { x: nx, y: ny };
    });
  }

  function reset() {
    setStarted(true);
    setPlayer({ x: 1, y: 2 });
    setCollected([]);
    setStatus("COLLECT STARS");
  }

  useEffect(() => {
    function onKey(e) {
      if (e.key === "ArrowLeft" || e.key === "a") move(-1, 0);
      else if (e.key === "ArrowRight" || e.key === "d") move(1, 0);
      else if (e.key === "ArrowUp" || e.key === "w") move(0, -1);
      else if (e.key === "ArrowDown" || e.key === "s") move(0, 1);
      else if (e.key === "Enter" || e.key === " ") reset();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const activeLink = collected.length ? links[(collected[collected.length - 1]) % Math.max(1, links.length)] : null;

  return (
    <div className="console-shell">
      <div className="console-brand">{brand}</div>
      <div className="console-bezel">
        <div className="console-screen">
          {!started ? (
            <div className="game-splash">
              <div className="game-title">{screenTitle}</div>
              <div className="game-sub">★ {links.length} SOCIAL LINKS</div>
              <button className="game-start-btn" onClick={() => { setStarted(true); setStatus("COLLECT STARS"); }}>
                START GAME
              </button>
            </div>
          ) : (
            <div className="game-grid-wrap">
              <div className="game-hud">
                <span>★ {collected.length}/{stars.length}</span>
                <span>{status}</span>
              </div>
              <div className="game-grid">
                {Array.from({ length: GRID_H }).map((_, y) =>
                  Array.from({ length: GRID_W }).map((__, x) => {
                    const isPlayer = player.x === x && player.y === y;
                    const star = stars.find((s) => s.x === x && s.y === y && !collected.includes(s.idx));
                    return (
                      <div key={`${x}-${y}`} className="game-cell">
                        {isPlayer ? <span className="sprite-player">◆</span> : star ? <span className="sprite-star">★</span> : null}
                      </div>
                    );
                  })
                )}
              </div>
              {activeLink && (
                <a className="game-unlocked" href={activeLink.url} target="_blank" rel="noreferrer">
                  OPEN {activeLink.label.toUpperCase()} ↗
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="console-controls">
        <div className="dpad">
          <button className="dpad-btn up" onClick={() => move(0, -1)} aria-label="Up">▲</button>
          <button className="dpad-btn left" onClick={() => move(-1, 0)} aria-label="Left">◀</button>
          <div className="dpad-center" />
          <button className="dpad-btn right" onClick={() => move(1, 0)} aria-label="Right">▶</button>
          <button className="dpad-btn down" onClick={() => move(0, 1)} aria-label="Down">▼</button>
        </div>
        <div className="ab-buttons">
          <button className="ab-btn" onClick={() => activeLink ? window.open(activeLink.url, "_blank") : move(1, 0)}>B</button>
          <button className="ab-btn a" onClick={reset}>A</button>
        </div>
      </div>
      <div className="console-pills">
        <button onClick={reset}>RESET</button>
        <button onClick={() => setStarted(true)}>START</button>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Editorial hardcover flipping storybook matching the terracotta-bound cream spread:
 * real 3D CSS perspective page flip animation on Previous / Next, left chapter title page
 * with giant watermark number & dashed journey path, right serif prose page with drop cap.
 */
export default function StoryBookModal({ chapters = [], chapterIdx, setChapterIdx, ownerName = "Harsh Mehrotra", onClose }) {
  const [flipDir, setFlipDir] = useState(null); // "next" | "prev" | null
  const total = Math.max(1, chapters.length);
  const safeIdx = ((chapterIdx % total) + total) % total;
  const ch = chapters[safeIdx] || {};

  function go(nextIdx, dir) {
    if (nextIdx < 0 || nextIdx >= total || flipDir) return;
    setFlipDir(dir);
    setTimeout(() => {
      setChapterIdx(nextIdx);
      setFlipDir(null);
    }, 640);
  }

  return (
    <div className="sb-overlay">
      <div className="sb-topbar">
        <span className="sb-meta">About me · {ownerName}</span>
        {onClose && (
          <button className="sb-close-pill" onClick={onClose}>
            Close ×
          </button>
        )}
      </div>

      <div className="sb-stage">
        <div className="sb-cover">
          <div className={`sb-spread ${flipDir ? `flip-${flipDir}` : ""}`}>
            <div className="sb-gutter" />

            {/* Left page */}
            <div className="sb-page sb-left">
              <div className="sb-eyebrow">
                CHAPTER {ch.number || String(safeIdx + 1).padStart(2, "0")} OF {String(total).padStart(2, "0")}
              </div>
              <div className="sb-big-num">{ch.number || String(safeIdx + 1).padStart(2, "0")}</div>
              <h2 className="sb-heading">{ch.title}</h2>
              <div className="sb-rule" />
              <div className="sb-spacer" />
              <svg viewBox="0 0 180 70" className="sb-path-art" aria-hidden="true">
                <circle cx="16" cy="52" r="4.5" fill="none" stroke="#c96737" strokeWidth="2" />
                <circle cx="16" cy="52" r="1.6" fill="#c96737" />
                <path
                  d="M22 50 C 48 16, 76 66, 108 32 C 122 18, 138 14, 154 14"
                  fill="none"
                  stroke="#c96737"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
                <path d="M154 8 L154 28 M154 8 L168 13 L154 18" fill="none" stroke="#c96737" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="sb-pagenum left">{safeIdx * 2 + 1}</div>
            </div>

            {/* Right page */}
            <div className="sb-page sb-right">
              <div className="sb-running-head">
                {ch.number || String(safeIdx + 1).padStart(2, "0")} · {(ch.title || "").toUpperCase()}
              </div>
              <div className="sb-prose">
                {String(ch.body || "")
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((para, pi) => (
                    <p key={pi} className={pi === 0 ? "sb-drop-cap" : ""}>
                      {para}
                    </p>
                  ))}
              </div>
              {ch.caption && <div className="sb-caption">{ch.caption}</div>}
              <div className="sb-pagenum right">{safeIdx * 2 + 2}</div>
            </div>

            {/* 3D Flipping Leaf */}
            {flipDir && <div className={`sb-flip-leaf ${flipDir}`} aria-hidden="true" />}
          </div>
        </div>
      </div>

      {/* Bottom floating frosted pagination pill matching reference */}
      <div className="sb-pager">
        <button onClick={() => go(safeIdx - 1, "prev")} disabled={safeIdx === 0}>
          <ChevronLeft size={15} /> Previous
        </button>
        <div className="sb-pager-mid">
          <span>Chapter {safeIdx + 1} of {total}</span>
          <div className="sb-pager-dots">
            {chapters.map((c, i) => (
              <button
                key={c.id || i}
                className={i === safeIdx ? "active" : ""}
                onClick={() => go(i, i > safeIdx ? "next" : "prev")}
                aria-label={`Go to chapter ${i + 1}`}
              />
            ))}
          </div>
        </div>
        <button onClick={() => go(safeIdx + 1, "next")} disabled={safeIdx === total - 1}>
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { Pause, Play } from "lucide-react";
import { statuses, type Published } from "./model";

export function Masthead() {
  const [paused, setPaused] = useState(false);
  return (
    <section className={"hero" + (paused ? " paused" : "")}>
      <div className="hero-text">
        <small>
          Payout Rejected <em>/</em> Demo edition
        </small>
        <h1>
          Payout denial <span>tracker.</span>
        </h1>
        <p>Follow trader reports, firm replies and case outcomes.</p>
      </div>
      <svg viewBox="0 0 600 250" className="orbit-scene" aria-hidden="true">
        <defs>
          <radialGradient id="solar">
            <stop stopColor="#ffb838" stopOpacity=".35" />
            <stop offset="1" stopColor="#f69927" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ribbon">
            <stop stopColor="#e89927" stopOpacity="0" />
            <stop offset=".45" stopColor="#ffbf50" />
            <stop offset=".67" stopColor="#fff4cb" />
            <stop offset="1" stopColor="#f68b26" stopOpacity=".3" />
          </linearGradient>
          <radialGradient id="metal" cx=".28" cy=".19" r=".9">
            <stop stopColor="#ffe1a1" />
            <stop offset=".09" stopColor="#c08c3c" />
            <stop offset=".4" stopColor="#58401d" />
            <stop offset=".83" stopColor="#100f0d" />
            <stop offset="1" stopColor="#936227" />
          </radialGradient>
          <clipPath id="disc">
            <circle cx="350" cy="126" r="86" />
          </clipPath>
        </defs>
        <ellipse cx="350" cy="126" rx="244" ry="151" fill="url(#solar)" />
        <g className="stream">
          {Array.from({ length: 28 }, (_, i) => (
            <path
              key={i}
              stroke="url(#ribbon)"
              fill="none"
              opacity=".44"
              strokeWidth=".8"
              d={`M0 ${90 + i * 5} C152 ${-40 + i * 7} 220 ${292 - i * 4} 352 ${166 + i} S525 ${-55 + i * 3} 658 ${113 + i * 3}`}
            />
          ))}
        </g>
        <g transform="rotate(-18 350 126)" fill="none" stroke="url(#ribbon)">
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx="350"
              cy="126"
              rx={170 + i * 32}
              ry={48 + i * 9}
              opacity=".64"
              strokeDasharray={i === 1 ? "2 6" : ""}
            />
          ))}
        </g>
        <circle
          cx="350"
          cy="126"
          r="86"
          fill="url(#metal)"
          stroke="#ffdc92"
          strokeWidth="1.5"
        />
        <g clipPath="url(#disc)">
          <g className="globe" fill="none" stroke="#ffdc8e" strokeWidth=".75">
            {Array.from({ length: 35 }, (_, i) => (
              <ellipse
                key={i}
                cx="350"
                cy="126"
                rx={86}
                ry={12 + i * 2.2}
                transform={`rotate(${i * 4} 350 126)`}
                opacity={0.79 - i * 0.017}
              />
            ))}
          </g>
        </g>
        <g transform="rotate(-18 350 126)">
          <path
            d="M180 126a170 48 0 0 0 340 0"
            fill="none"
            stroke="#ffe4a4"
            strokeWidth="1.4"
          />
          <g className="traveler">
            <circle r="12" fill="#ffa932" opacity=".22" />
            <circle r="5" fill="#fff1be" />
          </g>
        </g>
        {Array.from({ length: 54 }, (_, i) => (
          <circle
            className="spark"
            style={{ animationDelay: -i * 0.42 + "s" }}
            key={i}
            cx={108 + ((i * 131) % 487)}
            cy={12 + ((i * 77) % 224)}
            r={i % 6 === 0 ? 1.7 : 0.7}
            fill="#ffdd91"
          />
        ))}
      </svg>
      <button
        className="motion-control"
        aria-label={paused ? "Play animation" : "Pause animation"}
        onClick={() => setPaused((v) => !v)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </section>
  );
}
export function OutcomeChart({
  cases,
  status,
  select,
}: {
  cases: Published[];
  status: string;
  select: (s: string) => void;
}) {
  const counts = statuses.map(
    (s) => cases.filter((c) => c.status === s).length,
  );
  const total = cases.length;
  const [hover, setHover] = useState(-1);
  const active = hover >= 0 ? hover : statuses.findIndex((s) => s === status);
  const segments = counts.map((n) => (total ? (n * 100) / total : 0));
  return (
    <section className="panel outcome" aria-label="Case overview">
      <div className="row">
        <h3>Case status</h3>
        <small>Demo</small>
      </div>
      <div className="dial">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle
            cx="100"
            cy="100"
            r="94"
            stroke="#47474b"
            strokeDasharray="1 5"
            fill="none"
          />
          <circle
            cx="100"
            cy="100"
            r="76"
            stroke="#28292e"
            strokeWidth="17"
            fill="none"
          />
          {segments.map(
            (width, i) =>
              width > 0 && (
                <circle
                  key={i}
                  className={
                    "slice s" +
                    i +
                    (active >= 0 && active !== i ? " muted" : "")
                  }
                  transform="rotate(-90 100 100)"
                  cx="100"
                  cy="100"
                  r="76"
                  fill="none"
                  strokeWidth={active === i ? 21 : 17}
                  pathLength="100"
                  strokeDasharray={
                    Math.max(0.1, width - (width === 100 ? 0 : 1.2)) + " 100"
                  }
                  strokeDashoffset={
                    -segments.slice(0, i).reduce((a, b) => a + b, 0)
                  }
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(-1)}
                  onClick={() => select(statuses[i])}
                />
              ),
          )}
        </svg>
        <div>
          <strong>{active < 0 ? total : counts[active]}</strong>
          <span>{active < 0 ? "Published" : statuses[active]}</span>
        </div>
      </div>
      <div className="legend">
        {statuses.map((s, i) => (
          <button
            key={s}
            aria-pressed={s === status}
            className={"s" + i}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(-1)}
            onClick={() => select(s)}
          >
            <span />
            {s}
            <b>{counts[i]}</b>
          </button>
        ))}
      </div>
    </section>
  );
}

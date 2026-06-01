"use client";

import { useState, useEffect } from "react";
import { Rocket, Mail, Target, Link2, User } from "lucide-react";

interface GeneratingPanelProps {
  messages: string[];
  onCancel: () => void;
  title?: string;
  prospectName?: string | null;
  prospectIndex?: number | null;
  totalProspects?: number | null;
}

const STARS = [
  { top: "8%",  left: "12%", opacity: 0.6 },
  { top: "15%", left: "78%", opacity: 0.4 },
  { top: "22%", left: "55%", opacity: 0.7 },
  { top: "35%", left: "20%", opacity: 0.3 },
  { top: "42%", left: "88%", opacity: 0.5 },
  { top: "55%", left: "5%",  opacity: 0.4 },
  { top: "62%", left: "65%", opacity: 0.6 },
  { top: "72%", left: "38%", opacity: 0.3 },
  { top: "80%", left: "82%", opacity: 0.5 },
  { top: "90%", left: "22%", opacity: 0.4 },
];

const ORBIT_ICONS = [
  { Icon: Mail,     top: "10%",  left: "10%",  delay: "0s"    },
  { Icon: Target,   top: "10%",  right: "10%", delay: "0.4s"  },
  { Icon: Link2,    bottom: "10%", left: "10%", delay: "0.8s" },
  { Icon: User,     bottom: "10%", right: "10%", delay: "1.2s" },
] as const;

export function GeneratingPanel({
  messages,
  onCancel,
  title = "Crafting Your Outreach",
  prospectName,
  prospectIndex,
  totalProspects,
}: GeneratingPanelProps) {
  const [msgIdx, setMsgIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const msgTimer = setInterval(
      () => setMsgIdx((i) => (i + 1) % messages.length),
      3000
    );
    const elapsedTimer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => {
      clearInterval(msgTimer);
      clearInterval(elapsedTimer);
    };
  }, [messages.length]);

  const mins = Math.floor(elapsed / 60);
  const secs = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="w-[480px] max-w-full rounded-2xl overflow-hidden shadow-2xl shadow-blue-500/20 bg-gradient-to-b from-slate-900 via-blue-950 to-purple-950 text-white">

      {/* Hero illustration */}
      <div className="relative h-52 flex items-center justify-center">

        {/* Stars */}
        {STARS.map((s, i) => (
          <span
            key={i}
            className="absolute w-1 h-1 rounded-full bg-white animate-pulse"
            style={{ top: s.top, left: s.left, opacity: s.opacity, animationDelay: `${i * 0.3}s` }}
          />
        ))}

        {/* Orbiting icons */}
        {ORBIT_ICONS.map(({ Icon, delay, ...pos }, i) => (
          <div
            key={i}
            className="absolute flex items-center justify-center w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm animate-bounce"
            style={{ ...pos, animationDelay: delay }}
          >
            <Icon size={16} className="text-white/80" />
          </div>
        ))}

        {/* Rocket */}
        <Rocket size={72} className="text-white animate-pulse relative z-10" />
      </div>

      {/* Text content */}
      <div className="px-8 pb-8 space-y-5 text-center">

        {/* Headline */}
        <div>
          <h2 className="text-2xl font-bold text-white">{title}</h2>
          <p className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            That Opens Doors
          </p>
        </div>

        {/* Prospect identity */}
        {prospectName && (
          <div className="text-center">
            {totalProspects != null && totalProspects > 1 && prospectIndex != null && (
              <p className="text-sm text-slate-300 uppercase tracking-wider mb-1">
                Prospect {prospectIndex} of {totalProspects}
              </p>
            )}
            <p className="text-lg font-medium text-white max-w-xs mx-auto truncate">
              {prospectName}
            </p>
          </div>
        )}

        {/* Rotating tagline */}
        <p className="text-sm text-gray-400 min-h-[1.25rem]">{messages[msgIdx]}</p>

        {/* Cancel */}
        <button
          onClick={onCancel}
          className="px-4 py-2 rounded-md bg-red-500/10 text-red-400 hover:bg-red-500/20 text-sm font-medium transition-colors"
        >
          Cancel
        </button>

        {/* Elapsed */}
        <div className="space-y-1">
          <p className="text-xs text-gray-500">Elapsed: {mins}:{secs}</p>
          <p className="text-xs text-gray-600">Typical: 30–90 seconds. First call after restart can be slower.</p>
        </div>
      </div>
    </div>
  );
}

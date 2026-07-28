"use client";

import { useRef, useEffect, useCallback, useState } from "react";

interface Segment {
  id: string;
  startMs: number;
  endMs: number;
  sourceText: string;
  characterName?: string | null;
}

interface WatermarkedPlayerProps {
  userEmail: string;
  segments: Segment[];
  totalDurationMs: number;
  onTimeUpdate?: (timeMs: number) => void;
}

const SCENE_COLORS = [
  "#1a1a2e", "#16213e", "#0f3460", "#1b262c",
  "#2d4059", "#222831", "#393e46", "#1b1b2f",
];

export function WatermarkedPlayer({
  userEmail,
  segments,
  totalDurationMs,
  onTimeUpdate,
}: WatermarkedPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const sessionIdRef = useRef(crypto.randomUUID().slice(0, 8));
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const startTsRef = useRef(0);
  const offsetRef = useRef(0);

  const activeSegment = segments.find(
    (s) => currentTimeMs >= s.startMs && currentTimeMs < s.endMs,
  );

  const drawFrame = useCallback(
    (timeMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 854;
      const H = 480;
      canvas.width = W;
      canvas.height = H;

      // Background — scene color based on active segment
      const segIdx = segments.findIndex(
        (s) => timeMs >= s.startMs && timeMs < s.endMs,
      );
      const bgColor = SCENE_COLORS[segIdx >= 0 ? segIdx % SCENE_COLORS.length : 0];
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, W, H);

      // Animated gradient overlay
      const grad = ctx.createLinearGradient(0, 0, W, H);
      const phase = (timeMs / 3000) % 1;
      grad.addColorStop(0, `hsla(${phase * 360}, 40%, 20%, 0.3)`);
      grad.addColorStop(1, `hsla(${(phase * 360 + 180) % 360}, 40%, 15%, 0.3)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Timeline bar at top
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fillRect(0, 0, W, 4);
      const progress = timeMs / totalDurationMs;
      ctx.fillStyle = "#5c7cfa";
      ctx.fillRect(0, 0, W * progress, 4);

      // Segment markers on timeline
      for (const seg of segments) {
        const x = (seg.startMs / totalDurationMs) * W;
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.fillRect(x, 0, 1, 4);
      }

      // Timecode display
      const tc = formatTimecode(timeMs);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = "bold 42px monospace";
      ctx.textAlign = "center";
      ctx.fillText(tc, W / 2, H / 2 - 40);

      // Active segment text
      if (activeSegment) {
        // Character name
        if (activeSegment.characterName) {
          ctx.fillStyle = "#5c7cfa";
          ctx.font = "bold 18px sans-serif";
          ctx.fillText(activeSegment.characterName, W / 2, H / 2 + 10);
        }

        // Source text (with word wrap)
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "16px sans-serif";
        const words = activeSegment.sourceText.split(" ");
        let line = "";
        let y = H / 2 + 40;
        for (const word of words) {
          const test = line + word + " ";
          if (ctx.measureText(test).width > W - 100) {
            ctx.fillText(line.trim(), W / 2, y);
            line = word + " ";
            y += 22;
          } else {
            line = test;
          }
        }
        ctx.fillText(line.trim(), W / 2, y);
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.font = "16px sans-serif";
        ctx.fillText("[ No active segment ]", W / 2, H / 2 + 20);
      }

      ctx.textAlign = "start";

      // ── Forensic watermark overlay ──
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#ffffff";
      ctx.font = "14px monospace";

      const now = new Date().toISOString().slice(0, 19);
      const wmText = `${userEmail} | ${now}`;

      ctx.translate(W / 2, H / 2);
      ctx.rotate(-Math.PI / 6);

      const wmWidth = ctx.measureText(wmText).width;
      const spacing = wmWidth + 80;

      for (let wy = -H; wy < H * 2; wy += 55) {
        for (let wx = -W; wx < W * 2; wx += spacing) {
          ctx.fillText(wmText, wx, wy);
        }
      }
      ctx.restore();

      // Session ID + timestamp in red (bottom-left)
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#ff3333";
      ctx.font = "11px monospace";
      ctx.fillText(`SID: ${sessionIdRef.current} | ${now}`, 10, H - 10);
      ctx.restore();

      // "PROTECTED CONTENT" label (top-right)
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "#ff3333";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "end";
      ctx.fillText("PROTECTED CONTENT — TPN COMPLIANT", W - 10, 20);
      ctx.restore();
    },
    [userEmail, segments, totalDurationMs, activeSegment],
  );

  const tick = useCallback(() => {
    const elapsed = Date.now() - startTsRef.current + offsetRef.current;
    const clamped = Math.min(elapsed, totalDurationMs);
    setCurrentTimeMs(clamped);
    onTimeUpdate?.(clamped);
    drawFrame(clamped);

    if (clamped < totalDurationMs) {
      animFrameRef.current = requestAnimationFrame(tick);
    } else {
      setIsPlaying(false);
    }
  }, [totalDurationMs, onTimeUpdate, drawFrame]);

  const play = useCallback(() => {
    startTsRef.current = Date.now();
    setIsPlaying(true);
    animFrameRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const pause = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    offsetRef.current = currentTimeMs;
    setIsPlaying(false);
  }, [currentTimeMs]);

  const seek = useCallback(
    (ms: number) => {
      offsetRef.current = ms;
      setCurrentTimeMs(ms);
      onTimeUpdate?.(ms);
      drawFrame(ms);
      if (isPlaying) {
        cancelAnimationFrame(animFrameRef.current);
        startTsRef.current = Date.now();
        animFrameRef.current = requestAnimationFrame(tick);
      }
    },
    [isPlaying, onTimeUpdate, drawFrame, tick],
  );

  // Draw initial frame
  useEffect(() => {
    drawFrame(0);
  }, [drawFrame]);

  useEffect(() => {
    return () => cancelAnimationFrame(animFrameRef.current);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-lg bg-black">
      <canvas
        ref={canvasRef}
        className="w-full cursor-pointer"
        style={{ aspectRatio: "16/9" }}
        onClick={() => (isPlaying ? pause() : play())}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-3 bg-gradient-to-t from-black/80 to-transparent p-3 pt-8">
        <button
          className="text-lg text-white hover:scale-110 transition-transform"
          onClick={() => (isPlaying ? pause() : play())}
        >
          {isPlaying ? "⏸" : "▶️"}
        </button>
        <input
          type="range"
          min={0}
          max={totalDurationMs}
          step={100}
          value={currentTimeMs}
          onChange={(e) => seek(Number(e.target.value))}
          className="flex-1 accent-brand-500"
        />
        <span className="text-xs font-mono text-white">
          {formatTimecode(currentTimeMs)} / {formatTimecode(totalDurationMs)}
        </span>
      </div>
    </div>
  );
}

function formatTimecode(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

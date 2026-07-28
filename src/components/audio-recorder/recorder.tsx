"use client";

import { useRef } from "react";
import { useAudioRecorder } from "./use-audio-recorder";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";

interface RecorderProps {
  segmentId: string;
  onRecordingComplete?: (blob: Blob, durationMs: number) => void;
}

export function Recorder({ segmentId, onRecordingComplete }: RecorderProps) {
  const wsRef = useRef<WebSocket | null>(null);

  const { state, start, stop } = useAudioRecorder({
    sampleRate: 48000,
    onDataAvailable: (data) => {
      // Stream audio chunks via WebSocket in real-time
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(data.buffer);
      }
    },
  });

  const handleStart = async () => {
    // Open WebSocket for real-time audio streaming
    const wsUrl = `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/api/audio/stream?segmentId=${segmentId}`;

    try {
      wsRef.current = new WebSocket(wsUrl);
      wsRef.current.binaryType = "arraybuffer";
    } catch {
      // WebSocket not available in demo mode — recording still works locally
    }

    await start();
  };

  const handleStop = () => {
    const blob = stop();

    wsRef.current?.close();
    wsRef.current = null;

    onRecordingComplete?.(blob, state.durationMs);
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border bg-white p-4">
      <div className="flex items-center gap-2">
        {state.isRecording ? (
          <Button variant="destructive" size="sm" onClick={handleStop}>
            Stop
          </Button>
        ) : (
          <Button size="sm" onClick={handleStart}>
            Record
          </Button>
        )}
      </div>

      {state.isRecording && (
        <>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
            <span className="text-sm font-mono">
              {formatDuration(state.durationMs)}
            </span>
          </div>

          {/* Audio level meter */}
          <div className="flex h-6 flex-1 items-end gap-px">
            {Array.from({ length: 20 }, (_, i) => {
              const threshold = i / 20;
              const active = state.audioLevel > threshold;
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-sm transition-colors ${
                    active
                      ? i > 15
                        ? "bg-red-500"
                        : i > 10
                          ? "bg-amber-500"
                          : "bg-green-500"
                      : "bg-gray-200"
                  }`}
                  style={{ height: `${20 + i * 4}%` }}
                />
              );
            })}
          </div>
        </>
      )}

      <div className="text-xs text-gray-500">
        48kHz / 16-bit / mono — AudioWorklet + WebSocket
      </div>
    </div>
  );
}

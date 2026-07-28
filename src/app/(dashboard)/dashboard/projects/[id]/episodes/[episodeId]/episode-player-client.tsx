"use client";

import { useState, useCallback } from "react";
import { WatermarkedPlayer } from "@/components/video-player/watermarked-player";
import { SegmentList } from "@/components/script-editor/segment-list";
import { Recorder } from "@/components/audio-recorder/recorder";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";
import * as Tabs from "@radix-ui/react-tabs";

interface SegmentData {
  id: string;
  orderIndex: number;
  startMs: number;
  endMs: number;
  sourceText: string;
  characterName?: string | null;
  translation: {
    id: string;
    text: string;
    status: string;
  } | null;
}

interface Annotation {
  id: string;
  segmentId: string;
  audioKey: string;
  durationMs: number;
  note: string | null;
  createdAt: string;
  user?: { id: string; name: string; role: string };
}

interface EpisodePlayerClientProps {
  segments: SegmentData[];
  totalDurationMs: number;
  userEmail: string;
  userRole: string;
}

export function EpisodePlayerClient({
  segments: initialSegments,
  totalDurationMs,
  userEmail,
  userRole,
}: EpisodePlayerClientProps) {
  const [segments, setSegments] = useState(initialSegments);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [loadingAnnotations, setLoadingAnnotations] = useState(false);
  const [saving, setSaving] = useState(false);

  const canEdit = ["studio_admin", "translator"].includes(userRole);
  const canReview = ["studio_admin", "project_manager", "reviewer", "voice_director"].includes(userRole);
  const canRecord = ["studio_admin", "reviewer", "voice_director"].includes(userRole);

  const handleTimeUpdate = useCallback((timeMs: number) => {
    setCurrentTimeMs(timeMs);
  }, []);

  const handleSegmentClick = useCallback(
    async (segment: { id: string }) => {
      setSelectedSegmentId(segment.id);
      setLoadingAnnotations(true);
      try {
        const res = await fetch(`/api/audio/upload?segmentId=${segment.id}`);
        if (res.ok) {
          const data = await res.json();
          setAnnotations(Array.isArray(data) ? data : []);
        }
      } catch {
        // non-critical
      } finally {
        setLoadingAnnotations(false);
      }
    },
    [],
  );

  const handleTranslationSave = useCallback(
    async (segmentId: string, text: string) => {
      setSaving(true);
      try {
        const res = await fetch(`/api/translations/${segmentId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (res.ok) {
          const data = await res.json();
          setSegments((prev) =>
            prev.map((s) =>
              s.id === segmentId
                ? { ...s, translation: { id: data.id, text: data.text, status: data.status } }
                : s,
            ),
          );
        }
      } catch {
        // handle error
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const handleReview = useCallback(
    async (segmentId: string, status: "approved" | "rejected", reviewNote?: string) => {
      try {
        const res = await fetch(`/api/translations/${segmentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, reviewNote }),
        });
        if (res.ok) {
          const data = await res.json();
          setSegments((prev) =>
            prev.map((s) =>
              s.id === segmentId
                ? { ...s, translation: { id: data.id, text: data.text, status: data.status } }
                : s,
            ),
          );
        }
      } catch {
        // handle error
      }
    },
    [],
  );

  const handleRecordingComplete = useCallback(
    async (blob: Blob, durationMs: number) => {
      if (!selectedSegmentId) return;

      const formData = new FormData();
      formData.append("audio", blob, "recording.wav");
      formData.append("segmentId", selectedSegmentId);
      formData.append("durationMs", String(durationMs));

      try {
        const res = await fetch("/api/audio/upload", {
          method: "POST",
          body: formData,
        });
        if (res.ok) {
          const data = await res.json();
          setAnnotations((prev) => [data, ...prev]);
        }
      } catch {
        // handle error
      }
    },
    [selectedSegmentId],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <div className="lg:col-span-3 space-y-4">
        <WatermarkedPlayer
          userEmail={userEmail}
          segments={segments}
          totalDurationMs={totalDurationMs}
          onTimeUpdate={handleTimeUpdate}
        />

        {canRecord && (
          <Recorder
            segmentId={selectedSegmentId ?? ""}
            onRecordingComplete={handleRecordingComplete}
          />
        )}

        {!canRecord && selectedSegmentId && (
          <p className="text-sm text-gray-400 px-2">
            Audio recording is not available for your role.
          </p>
        )}
      </div>

      <div className="lg:col-span-2">
        <Card className="h-full">
          <CardHeader className="pb-2">
            <Tabs.Root defaultValue="script">
              <Tabs.List className="flex gap-1 border-b">
                <Tabs.Trigger
                  value="script"
                  className="px-3 py-2 text-sm font-medium data-[state=active]:border-b-2 data-[state=active]:border-brand-600"
                >
                  Script
                </Tabs.Trigger>
                <Tabs.Trigger
                  value="annotations"
                  className="px-3 py-2 text-sm font-medium data-[state=active]:border-b-2 data-[state=active]:border-brand-600"
                >
                  Annotations
                  {annotations.length > 0 && (
                    <Badge variant="outline" className="ml-1">{annotations.length}</Badge>
                  )}
                </Tabs.Trigger>
              </Tabs.List>

              <Tabs.Content value="script" className="mt-3">
                <SegmentList
                  segments={segments}
                  currentTimeMs={currentTimeMs}
                  selectedSegmentId={selectedSegmentId}
                  onSegmentClick={handleSegmentClick}
                  onTranslationSave={handleTranslationSave}
                  onReview={canReview ? handleReview : undefined}
                  canEdit={canEdit}
                  saving={saving}
                />
              </Tabs.Content>

              <Tabs.Content value="annotations" className="mt-3">
                <div className="space-y-2">
                  {!selectedSegmentId ? (
                    <p className="text-sm text-gray-400">
                      Click a segment to see its voice annotations.
                    </p>
                  ) : loadingAnnotations ? (
                    <p className="text-sm text-gray-400">Loading annotations...</p>
                  ) : annotations.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      No voice annotations for this segment yet.
                    </p>
                  ) : (
                    annotations.map((ann) => (
                      <div
                        key={ann.id}
                        className="flex items-center gap-3 rounded-md border p-3"
                      >
                        <audio
                          src={ann.audioKey}
                          controls
                          className="h-8 flex-1"
                          preload="none"
                        />
                        <div className="text-xs text-gray-500 shrink-0">
                          <p>{ann.user?.name ?? "Unknown"}</p>
                          <p>{formatDuration(ann.durationMs)}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Tabs.Content>
            </Tabs.Root>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

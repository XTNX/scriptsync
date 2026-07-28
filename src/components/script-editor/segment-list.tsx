"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatTimecode } from "@/lib/utils";

interface Segment {
  id: string;
  orderIndex: number;
  startMs: number;
  endMs: number;
  sourceText: string;
  characterName?: string | null;
  translation?: {
    id?: string;
    text: string;
    status: string;
  } | null;
}

interface SegmentListProps {
  segments: Segment[];
  currentTimeMs: number;
  selectedSegmentId?: string | null;
  onSegmentClick: (segment: Segment) => void;
  onTranslationSave: (segmentId: string, text: string) => void;
  onReview?: (segmentId: string, status: "approved" | "rejected", note?: string) => void;
  canEdit?: boolean;
  saving?: boolean;
}

const STATUS_VARIANT = {
  pending: "outline",
  translating: "default",
  translated: "default",
  reviewing: "warning",
  approved: "success",
  rejected: "destructive",
} as const;

export function SegmentList({
  segments,
  currentTimeMs,
  selectedSegmentId,
  onSegmentClick,
  onTranslationSave,
  onReview,
  canEdit = false,
  saving = false,
}: SegmentListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  return (
    <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
      {segments.map((segment) => {
        const isActive =
          currentTimeMs >= segment.startMs && currentTimeMs < segment.endMs;
        const isSelected = segment.id === selectedSegmentId;
        const status = segment.translation?.status;
        const canReviewThis = onReview && status && ["translated", "reviewing"].includes(status);

        return (
          <div
            key={segment.id}
            className={`rounded-md border p-3 transition-colors cursor-pointer ${
              isActive
                ? "border-brand-500 bg-brand-50"
                : isSelected
                  ? "border-brand-300 bg-brand-50/50"
                  : "border-gray-200 hover:bg-gray-50"
            }`}
            onClick={() => onSegmentClick(segment)}
          >
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>
                {formatTimecode(segment.startMs)} — {formatTimecode(segment.endMs)}
              </span>
              <div className="flex items-center gap-1">
                {segment.characterName && (
                  <Badge variant="outline">{segment.characterName}</Badge>
                )}
                {segment.translation && (
                  <Badge
                    variant={
                      STATUS_VARIANT[
                        segment.translation.status as keyof typeof STATUS_VARIANT
                      ] ?? "outline"
                    }
                  >
                    {segment.translation.status}
                  </Badge>
                )}
              </div>
            </div>

            <p className="mt-1 text-sm">{segment.sourceText}</p>

            {editingId === segment.id ? (
              <div className="mt-2">
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="w-full rounded border px-2 py-1 text-sm"
                  rows={2}
                  autoFocus
                />
                <div className="mt-1 flex gap-1">
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTranslationSave(segment.id, editText);
                      setEditingId(null);
                    }}
                  >
                    {saving ? "Saving..." : "Save"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {segment.translation?.text ? (
                  <p
                    className={`mt-1 text-sm text-brand-700 ${canEdit ? "cursor-text hover:bg-brand-50" : ""}`}
                    onClick={(e) => {
                      if (!canEdit) return;
                      e.stopPropagation();
                      setEditingId(segment.id);
                      setEditText(segment.translation?.text ?? "");
                    }}
                  >
                    {segment.translation.text}
                  </p>
                ) : canEdit ? (
                  <button
                    className="mt-1 text-sm text-gray-400 italic hover:text-brand-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(segment.id);
                      setEditText("");
                    }}
                  >
                    + Add translation
                  </button>
                ) : null}

                {canReviewThis && (
                  <div className="mt-2 flex gap-1">
                    <Button
                      size="sm"
                      variant="default"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReview!(segment.id, "approved");
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReview!(segment.id, "rejected");
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

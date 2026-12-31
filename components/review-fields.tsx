"use client";

import Image from "next/image";
import {
  hasReviewText,
  REVIEW_TEXT_REQUIRED,
  type ReviewDraft,
  type ReviewImage,
} from "@/lib/data/review";
import { publicNoteImageUrl } from "@/lib/storage/note-image-url";
import { cn } from "@/lib/utils";
import {
  focusRatingPicker,
  RATING_REQUIRED,
  RatingPicker,
} from "@/components/rating-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type ReviewProblem = "text" | "rating";

/** The first thing stopping a review from being published, if any. */
export function findReviewProblem(
  review: ReviewDraft & { body?: string },
): ReviewProblem | null {
  if (!hasReviewText(review)) return "text";
  if (review.rating === null) return "rating";
  return null;
}

/** Moves focus to the field to fix. `id` is the one given to ReviewFields. */
export function focusReviewProblem(id: string, problem: ReviewProblem) {
  if (problem === "rating") focusRatingPicker(`${id}-rating`);
  else document.getElementById(`${id}-good`)?.focus();
}

type Props = {
  /** Prefix for element ids. */
  id: string;
  value: ReviewDraft;
  onChange: (value: ReviewDraft) => void;
  problem: ReviewProblem | null;
  /** Text from before good and bad were separate, when editing an old note. */
  oldText?: { value: string; onChange: (value: string) => void };
  /** Null when photos cannot be added yet, because nobody is signed in. */
  photos: {
    files: File[];
    onFilesChange: (files: File[]) => void;
    published?: ReviewImage[];
    removedIds?: string[];
    onToggleRemoved?: (id: string) => void;
  } | null;
};

/** The questions every review answers, shared by all review forms. */
export function ReviewFields({
  id,
  value,
  onChange,
  problem,
  oldText,
  photos,
}: Props) {
  const textMissing =
    problem === "text" && !hasReviewText({ ...value, body: oldText?.value });
  const textErrorId = `${id}-text-error`;
  const published = photos?.published ?? [];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Share the good and the bad in one review.
      </p>
      {oldText ? (
        <div className="flex flex-col gap-2 rounded-lg bg-muted p-3">
          <Label htmlFor={`${id}-old`}>Your original text</Label>
          <Textarea
            id={`${id}-old`}
            aria-describedby={`${id}-old-hint`}
            value={oldText.value}
            onChange={(e) => oldText.onChange(e.target.value)}
          />
          <p id={`${id}-old-hint`} className="text-xs text-muted-foreground">
            Move anything you like into the boxes below. What you leave here
            stays on your review.
          </p>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-good`}>What was good?</Label>
          <Textarea
            id={`${id}-good`}
            value={value.good}
            onChange={(e) => onChange({ ...value, good: e.target.value })}
            placeholder="Metro 5 minutes away, helpful owner"
            aria-invalid={textMissing || undefined}
            aria-describedby={textMissing ? textErrorId : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-bad`}>What was bad?</Label>
          <Textarea
            id={`${id}-bad`}
            value={value.bad}
            onChange={(e) => onChange({ ...value, bad: e.target.value })}
            placeholder="No water in summer, ₹20,000 cut from deposit"
            aria-invalid={textMissing || undefined}
            aria-describedby={textMissing ? textErrorId : undefined}
          />
        </div>
      </div>
      {textMissing ? (
        <p id={textErrorId} className="text-sm text-destructive" role="alert">
          {REVIEW_TEXT_REQUIRED}
        </p>
      ) : null}
      <RatingPicker
        id={`${id}-rating`}
        label="Overall, would you rent it again?"
        value={value.rating}
        onChange={(rating) => onChange({ ...value, rating })}
        error={
          problem === "rating" && value.rating === null ? RATING_REQUIRED : null
        }
      />
      {photos ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-files`}>Photos</Label>
          {published.length > 0 ? (
            <ul className="flex flex-wrap gap-3">
              {published.map((image, i) => {
                const removed = photos.removedIds?.includes(image.id) ?? false;
                return (
                  <li key={image.id} className="flex flex-col items-center gap-1">
                    <div className="relative size-24 overflow-hidden rounded-lg bg-muted">
                      <Image
                        src={publicNoteImageUrl(image.storage_path)}
                        alt={`Your photo ${i + 1}`}
                        fill
                        sizes="6rem"
                        className={cn("object-cover", removed && "opacity-25")}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={
                        removed ? `Keep photo ${i + 1}` : `Remove photo ${i + 1}`
                      }
                      onClick={() => photos.onToggleRemoved?.(image.id)}
                    >
                      {removed ? "Keep" : "Remove"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <Input
            id={`${id}-files`}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={(e) => photos.onFilesChange(Array.from(e.target.files ?? []))}
          />
          {photos.files.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              {photos.files.length} file(s) selected
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          You can add photos after you sign in.
        </p>
      )}
    </div>
  );
}

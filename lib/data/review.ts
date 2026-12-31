/** What someone fills in, before it is published. */
export type ReviewDraft = {
  good: string;
  bad: string;
  /** Null until the person chooses. */
  rating: number | null;
};

export type ReviewImage = {
  id: string;
  storage_path: string;
  sort_order: number;
};

/** A published review, or a note from before good and bad were separate. */
export type Review = {
  id: string;
  good: string;
  bad: string;
  /** Older free text. Empty on new reviews. */
  body: string;
  rating: number;
  created_at: string;
  is_current: boolean;
  note_images: ReviewImage[];
};

export const REVIEW_COLUMNS =
  "id, good, bad, body, rating, created_at, is_current, note_images (id, storage_path, sort_order)";

export const REVIEW_TEXT_REQUIRED = "Add what was good, what was bad, or both.";

/** Matches the property_notes_has_text database rule. */
export function hasReviewText(text: {
  good: string;
  bad: string;
  body?: string;
}): boolean {
  return Boolean(text.good.trim() || text.bad.trim() || text.body?.trim());
}

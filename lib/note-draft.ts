import { hasReviewText, type ReviewDraft } from "@/lib/data/review";

/**
 * Unpublished reviews, kept in this browser tab across the sign-in round trip.
 * One key per property, so a draft never appears on another one.
 */
function storageKey(propertyId: string): string {
  return `note-draft:${propertyId}`;
}

function isEmpty(draft: ReviewDraft): boolean {
  return !hasReviewText(draft) && draft.rating === null;
}

/** The saved draft, or null if there is none or it cannot be read. */
export function readNoteDraft(propertyId: string): ReviewDraft | null {
  try {
    const raw = sessionStorage.getItem(storageKey(propertyId));
    if (!raw) return null;
    const { good, bad, rating } = JSON.parse(raw) as Record<string, unknown>;
    const draft: ReviewDraft = {
      good: typeof good === "string" ? good : "",
      bad: typeof bad === "string" ? bad : "",
      rating: [1, 2, 3, 4, 5].includes(rating as number)
        ? (rating as number)
        : null,
    };
    return isEmpty(draft) ? null : draft;
  } catch {
    return null;
  }
}

/** Returns false if the browser refused to store it, e.g. storage is blocked. */
export function saveNoteDraft(propertyId: string, draft: ReviewDraft): boolean {
  try {
    if (isEmpty(draft)) {
      sessionStorage.removeItem(storageKey(propertyId));
    } else {
      sessionStorage.setItem(storageKey(propertyId), JSON.stringify(draft));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearNoteDraft(propertyId: string): void {
  saveNoteDraft(propertyId, { good: "", bad: "", rating: null });
}

/** An unpublished review, kept in this browser tab across the sign-in round trip. */
export type NoteDraft = {
  body: string;
  rating: number | null;
};

/** One key per property, so a draft never appears on another one. */
function storageKey(propertyId: string): string {
  return `note-draft:${propertyId}`;
}

/** The saved draft, or null if there is none or it cannot be read. */
export function readNoteDraft(propertyId: string): NoteDraft | null {
  try {
    const raw = sessionStorage.getItem(storageKey(propertyId));
    if (!raw) return null;
    const { body, rating } = JSON.parse(raw) as Record<string, unknown>;
    const draft: NoteDraft = {
      body: typeof body === "string" ? body : "",
      rating: [1, 2, 3, 4, 5].includes(rating as number)
        ? (rating as number)
        : null,
    };
    return draft.body || draft.rating !== null ? draft : null;
  } catch {
    return null;
  }
}

/** Returns false if the browser refused to store it, e.g. storage is blocked. */
export function saveNoteDraft(propertyId: string, draft: NoteDraft): boolean {
  try {
    if (draft.body || draft.rating !== null) {
      sessionStorage.setItem(storageKey(propertyId), JSON.stringify(draft));
    } else {
      sessionStorage.removeItem(storageKey(propertyId));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearNoteDraft(propertyId: string): void {
  saveNoteDraft(propertyId, { body: "", rating: null });
}

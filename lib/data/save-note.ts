import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReviewImage } from "@/lib/data/review";

function extFromFile(file: File): string {
  const name = file.name.toLowerCase();
  const dot = name.lastIndexOf(".");
  if (dot !== -1) {
    const e = name.slice(dot + 1);
    if (["jpg", "jpeg", "png", "webp", "gif"].includes(e)) {
      return e === "jpeg" ? "jpg" : e;
    }
  }
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/gif") return "gif";
  return "jpg";
}

/** What has already been saved, so retrying after a failure never duplicates it. */
export type NoteSaveProgress = {
  /** Set from the start when editing a published review. */
  noteId?: string;
  /** Whether the latest text and rating reached the database. */
  textSaved: boolean;
  savedFiles: Set<File>;
};

export function newNoteSaveProgress(noteId?: string): NoteSaveProgress {
  return { noteId, textSaved: false, savedFiles: new Set() };
}

export type NoteSaveError = {
  message: string;
  /** The database refused a second review of this flat by the same person. */
  alreadyReviewed?: boolean;
};

const UNIQUE_VIOLATION = "23505";

/**
 * Saves a review and its images. Returns an error, or null on success.
 * Call again with the same `progress` to resume after a failure.
 */
export async function saveNoteWithImages(
  supabase: SupabaseClient,
  note: {
    propertyId: string;
    userId: string;
    good: string;
    bad: string;
    /** Older free text; leave out to keep it as it is. */
    body?: string;
    rating: number;
    files: File[];
    /** Published photos to delete. */
    removedImages?: ReviewImage[];
    /** Position of the first new photo, after any published ones. */
    firstSortOrder?: number;
  },
  progress: NoteSaveProgress,
): Promise<NoteSaveError | null> {
  const fields = {
    good: note.good.trim(),
    bad: note.bad.trim(),
    rating: note.rating,
    ...(note.body === undefined ? {} : { body: note.body.trim() }),
  };
  progress.textSaved = false;

  if (progress.noteId) {
    // Also covers text or rating edited since a failed attempt.
    const { data, error } = await supabase
      .from("property_notes")
      .update(fields)
      .eq("id", progress.noteId)
      .select("id");
    if (error) return { message: error.message };
    if (data.length === 0) {
      return { message: "This review can no longer be edited. Reload the page." };
    }
  } else {
    const { data, error } = await supabase
      .from("property_notes")
      .insert({
        property_id: note.propertyId,
        author_id: note.userId,
        ...fields,
      })
      .select("id")
      .single();
    if (error?.code === UNIQUE_VIOLATION) {
      return {
        message: "You have already reviewed this flat.",
        alreadyReviewed: true,
      };
    }
    if (error || !data) {
      return { message: error?.message ?? "Could not save your review." };
    }
    progress.noteId = data.id as string;
  }
  progress.textSaved = true;

  const removed = note.removedImages ?? [];
  if (removed.length > 0) {
    const { error } = await supabase
      .from("note_images")
      .delete()
      .in(
        "id",
        removed.map((image) => image.id),
      );
    if (error) return { message: `Could not remove photos: ${error.message}` };
    // The photo is already off the page; a leftover file is not worth failing for.
    const { error: storageError } = await supabase.storage
      .from("note-images")
      .remove(removed.map((image) => image.storage_path));
    if (storageError) console.error("note-images remove:", storageError);
  }

  for (const [i, file] of note.files.entries()) {
    if (progress.savedFiles.has(file)) continue;

    const path = `${progress.noteId}/${crypto.randomUUID()}.${extFromFile(file)}`;
    const { error: uploadError } = await supabase.storage
      .from("note-images")
      .upload(path, file, { upsert: false });
    if (uploadError) return { message: `${file.name}: ${uploadError.message}` };

    const { error: rowError } = await supabase.from("note_images").insert({
      note_id: progress.noteId,
      storage_path: path,
      sort_order: (note.firstSortOrder ?? 0) + i,
    });
    if (rowError) {
      await supabase.storage.from("note-images").remove([path]);
      return { message: `${file.name}: ${rowError.message}` };
    }
    progress.savedFiles.add(file);
  }

  return null;
}

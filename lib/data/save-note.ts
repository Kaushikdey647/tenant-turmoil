import type { SupabaseClient } from "@supabase/supabase-js";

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
  noteId?: string;
  savedFiles: Set<File>;
};

export function newNoteSaveProgress(): NoteSaveProgress {
  return { savedFiles: new Set() };
}

/**
 * Saves a note and its images. Returns an error message, or null on success.
 * Call again with the same `progress` to resume after a failure.
 */
export async function saveNoteWithImages(
  supabase: SupabaseClient,
  note: {
    propertyId: string;
    userId: string;
    body: string;
    rating: number;
    files: File[];
  },
  progress: NoteSaveProgress,
): Promise<string | null> {
  const body = note.body.trim();

  if (progress.noteId) {
    // The text or rating may have been edited since the failed attempt.
    const { error } = await supabase
      .from("property_notes")
      .update({ body, rating: note.rating })
      .eq("id", progress.noteId);
    if (error) return error.message;
  } else {
    const { data, error } = await supabase
      .from("property_notes")
      .insert({
        property_id: note.propertyId,
        author_id: note.userId,
        body,
        rating: note.rating,
      })
      .select("id")
      .single();
    if (error || !data) return error?.message ?? "Could not save note.";
    progress.noteId = data.id as string;
  }

  for (const [i, file] of note.files.entries()) {
    if (progress.savedFiles.has(file)) continue;

    const path = `${progress.noteId}/${crypto.randomUUID()}.${extFromFile(file)}`;
    const { error: uploadError } = await supabase.storage
      .from("note-images")
      .upload(path, file, { upsert: false });
    if (uploadError) return `${file.name}: ${uploadError.message}`;

    const { error: rowError } = await supabase.from("note_images").insert({
      note_id: progress.noteId,
      storage_path: path,
      sort_order: i,
    });
    if (rowError) {
      await supabase.storage.from("note-images").remove([path]);
      return `${file.name}: ${rowError.message}`;
    }
    progress.savedFiles.add(file);
  }

  return null;
}

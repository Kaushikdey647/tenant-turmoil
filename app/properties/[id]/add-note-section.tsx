"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { loginHref } from "@/lib/auth/next-path";
import { newNoteSaveProgress, saveNoteWithImages } from "@/lib/data/save-note";
import {
  clearNoteDraft,
  readNoteDraft,
  saveNoteDraft,
  type NoteDraft,
} from "@/lib/note-draft";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  focusRatingPicker,
  RATING_REQUIRED,
  RatingPicker,
} from "@/components/rating-picker";
import { FormDisclosure } from "./form-disclosure";

/** Where sign-in returns to, so the restored draft is on screen. */
const SECTION_ID = "add-review";

const noSubscription = () => () => {};

type Props = {
  propertyId: string;
  /** Signed-out visitors can write first, and sign in to publish. */
  signedIn: boolean;
  /** Listing owner may add further notes on their own place. */
  isOwner?: boolean;
};

export function AddNoteSection(props: Props) {
  // Drafts exist only in the browser, so the form starts over once it can read them.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

  return (
    <section id={SECTION_ID} className="scroll-mt-24">
      <NoteForm
        key={`${props.propertyId}:${hydrated}`}
        {...props}
        initialDraft={hydrated ? readNoteDraft(props.propertyId) : null}
      />
    </section>
  );
}

function NoteForm({
  propertyId,
  signedIn,
  isOwner = false,
  initialDraft,
}: Props & { initialDraft: NoteDraft | null }) {
  const router = useRouter();
  const [body, setBody] = useState(initialDraft?.body ?? "");
  const [rating, setRating] = useState(initialDraft?.rating ?? null);
  const [restored, setRestored] = useState(initialDraft !== null);
  const [ratingError, setRatingError] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const progressRef = useRef(newNoteSaveProgress());

  function updateDraft(draft: NoteDraft) {
    setBody(draft.body);
    setRating(draft.rating);
    // Once the note itself is saved, a leftover draft could be published twice.
    if (!progressRef.current.noteId) saveNoteDraft(propertyId, draft);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRatingError(false);

    if (!body.trim()) {
      setError("Describe what happened.");
      return;
    }
    if (rating === null) {
      setRatingError(true);
      focusRatingPicker("add-note-rating");
      return;
    }

    if (!signedIn) {
      if (!saveNoteDraft(propertyId, { body, rating })) {
        setError(
          "Your browser can't keep this review while you sign in. Copy your text, log in, then paste it here.",
        );
        return;
      }
      setPending(true);
      router.push(loginHref(`/properties/${propertyId}#${SECTION_ID}`));
      return;
    }

    setPending(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setPending(false);
      setError("You are not signed in.");
      return;
    }

    const saveError = await saveNoteWithImages(
      supabase,
      { propertyId, userId: user.id, body, rating, files },
      progressRef.current,
    );
    if (progressRef.current.noteId) clearNoteDraft(propertyId);
    if (saveError) {
      setPending(false);
      setError(saveError);
      return;
    }

    progressRef.current = newNoteSaveProgress();
    setBody("");
    setFiles([]);
    setRating(null);
    setRestored(false);
    setPending(false);
    router.refresh();
  }

  const title = !signedIn
    ? "Lived here? Add your review"
    : isOwner
      ? "Add another note"
      : "Add a note";

  return (
    <FormDisclosure
      label={title}
      defaultOpen={initialDraft !== null}
      // Signed-out visitors came to read, so the form stays closed on desktop too.
      collapseOnDesktop={!signedIn}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="flex flex-col gap-4"
          >
            {signedIn && restored ? (
              <p className="text-sm text-muted-foreground" role="status">
                We kept your review. Add photos if you like, then publish it.
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="add-note-body">What happened?</Label>
              <Textarea
                id="add-note-body"
                value={body}
                onChange={(e) => updateDraft({ body: e.target.value, rating })}
                rows={4}
              />
            </div>
            <RatingPicker
              id="add-note-rating"
              label="Rating"
              value={rating}
              onChange={(value) => updateDraft({ body, rating: value })}
              error={ratingError && rating === null ? RATING_REQUIRED : null}
            />
            {signedIn ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="add-note-files">Photos</Label>
                <Input
                  id="add-note-files"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={(e) => {
                    const list = e.target.files;
                    setFiles(list ? Array.from(list) : []);
                  }}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                You can add photos after you sign in.
              </p>
            )}
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Spinner />
                  {signedIn ? "Saving…" : "Opening sign-in…"}
                </>
              ) : signedIn ? (
                "Publish note"
              ) : (
                "Sign in to publish"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </FormDisclosure>
  );
}

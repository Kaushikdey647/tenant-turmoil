"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { loginHref } from "@/lib/auth/next-path";
import type { Review, ReviewDraft } from "@/lib/data/review";
import { newNoteSaveProgress, saveNoteWithImages } from "@/lib/data/save-note";
import { clearNoteDraft, readNoteDraft, saveNoteDraft } from "@/lib/note-draft";
import {
  findReviewProblem,
  focusReviewProblem,
  ReviewFields,
  type ReviewProblem,
} from "@/components/review-fields";
import { ReviewText } from "@/components/review-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { FormDisclosure } from "./form-disclosure";

/** Where sign-in returns to, so the restored draft is on screen. */
const SECTION_ID = "add-review";
const FIELDS_ID = "review";

const noSubscription = () => () => {};

type Props = {
  propertyId: string;
  /** Signed-out visitors can write first, and sign in to publish. */
  signedIn: boolean;
  /** The visitor's current review of this flat, which they edit instead of adding another. */
  review: Review | null;
};

function sameAsPublished(draft: ReviewDraft, review: Review): boolean {
  return (
    draft.good.trim() === review.good &&
    draft.bad.trim() === review.bad &&
    draft.rating === review.rating
  );
}

export function ReviewSection(props: Props) {
  const { propertyId, review } = props;
  // Drafts exist only in the browser, so the form starts over once it can read them.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  /** Counts saves and cancels, each of which closes and resets the form. */
  const [resets, setResets] = useState(0);

  let draft = hydrated ? readNoteDraft(propertyId) : null;
  if (draft && review && sameAsPublished(draft, review)) draft = null;

  return (
    <section id={SECTION_ID} className="scroll-mt-24">
      <ReviewForm
        key={[propertyId, hydrated, resets, JSON.stringify(review)].join()}
        {...props}
        initialDraft={draft}
        onClose={() => setResets((n) => n + 1)}
      />
    </section>
  );
}

function ReviewForm({
  propertyId,
  signedIn,
  review,
  initialDraft,
  onClose,
}: Props & { initialDraft: ReviewDraft | null; onClose: () => void }) {
  const router = useRouter();
  const published: ReviewDraft = {
    good: review?.good ?? "",
    bad: review?.bad ?? "",
    rating: review?.rating ?? null,
  };
  const [value, setValue] = useState(
    review ? published : (initialDraft ?? published),
  );
  const [oldText, setOldText] = useState(review?.body ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  /** A draft written while a published review exists: the person picks one. */
  const [choosing, setChoosing] = useState(
    review !== null && initialDraft !== null,
  );
  const [editingDraft, setEditingDraft] = useState(false);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const progressRef = useRef(newNoteSaveProgress(review?.id));

  function updateValue(next: ReviewDraft) {
    setValue(next);
    // Once a new review is saved, a leftover draft would offer it again.
    const keepDraft = review ? editingDraft : !progressRef.current.noteId;
    if (keepDraft) saveNoteDraft(propertyId, next);
  }

  function continueWithDraft(draft: ReviewDraft) {
    setValue(draft);
    setEditingDraft(true);
    setChoosing(false);
  }

  function continueWithPublished() {
    clearNoteDraft(propertyId);
    setChoosing(false);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const found = findReviewProblem({ ...value, body: oldText });
    setProblem(found);
    if (found || value.rating === null) {
      if (found) focusReviewProblem(FIELDS_ID, found);
      return;
    }

    if (!signedIn) {
      if (!saveNoteDraft(propertyId, value)) {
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

    const images = review?.note_images ?? [];
    const saveError = await saveNoteWithImages(
      supabase,
      {
        propertyId,
        userId: user.id,
        good: value.good,
        bad: value.bad,
        rating: value.rating,
        body: review?.body ? oldText : undefined,
        files,
        removedImages: images.filter((image) => removedIds.includes(image.id)),
        firstSortOrder: Math.max(-1, ...images.map((i) => i.sort_order)) + 1,
      },
      progressRef.current,
    );
    if (progressRef.current.textSaved) clearNoteDraft(propertyId);
    if (saveError) {
      setPending(false);
      setError(saveError.message);
      if (saveError.alreadyReviewed) {
        // Reviewed in another tab: reload that review and offer both versions.
        saveNoteDraft(propertyId, value);
        router.refresh();
      }
      return;
    }

    router.refresh();
    onClose();
  }

  const title = review
    ? "Edit your review"
    : signedIn
      ? "Add your review"
      : "Lived here? Add your review";

  return (
    <FormDisclosure
      label={title}
      variant={review ? "outline" : "default"}
      defaultOpen={initialDraft !== null}
      // Signed-out visitors came to read, and reviewers are already done, so
      // the form stays closed on desktop too.
      collapseOnDesktop={!signedIn || review !== null}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          {choosing && initialDraft ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm" role="status">
                You have already reviewed this flat. Which version do you want to
                continue with? Nothing changes until you save.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <Version
                  title="What you just wrote"
                  version={initialDraft}
                  action="Use what I just wrote"
                  onChoose={() => continueWithDraft(initialDraft)}
                />
                <Version
                  title="Your published review"
                  version={{ ...published, body: review?.body }}
                  action="Keep my published review"
                  onChoose={continueWithPublished}
                />
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void onSubmit(e)}
              className="flex flex-col gap-4"
            >
              {signedIn && !review && initialDraft ? (
                <p className="text-sm text-muted-foreground" role="status">
                  We kept your review. Add photos if you like, then publish it.
                </p>
              ) : null}
              <ReviewFields
                id={FIELDS_ID}
                value={value}
                onChange={updateValue}
                problem={problem}
                oldText={
                  review?.body
                    ? { value: oldText, onChange: setOldText }
                    : undefined
                }
                photos={
                  signedIn
                    ? {
                        files,
                        onFilesChange: setFiles,
                        published: review?.note_images,
                        removedIds,
                        onToggleRemoved: (id) =>
                          setRemovedIds((ids) =>
                            ids.includes(id)
                              ? ids.filter((other) => other !== id)
                              : [...ids, id],
                          ),
                      }
                    : null
                }
              />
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
                ) : !signedIn ? (
                  "Sign in to publish"
                ) : review ? (
                  "Save changes"
                ) : (
                  "Publish review"
                )}
              </Button>
              {review ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={onClose}
                >
                  Cancel
                </Button>
              ) : null}
            </form>
          )}
        </CardContent>
      </Card>
    </FormDisclosure>
  );
}

function Version({
  title,
  version,
  action,
  onChoose,
}: {
  title: string;
  version: ReviewDraft & { body?: string };
  action: string;
  onChoose: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">
        {version.rating === null ? "No rating yet" : `${version.rating} / 5`}
      </p>
      <ReviewText {...version} stacked />
      <Button
        type="button"
        variant="outline"
        className="mt-auto"
        onClick={onChoose}
      >
        {action}
      </Button>
    </div>
  );
}

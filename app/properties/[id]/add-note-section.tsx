"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { newNoteSaveProgress, saveNoteWithImages } from "@/lib/data/save-note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { RatingPicker } from "@/components/rating-picker";
import { MobileDisclosure } from "./mobile-disclosure";

type Props = {
  propertyId: string;
  /** Listing owner may add further notes on their own place. */
  isOwner?: boolean;
};

export function AddNoteSection({ propertyId, isOwner = false }: Props) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(5);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const progressRef = useRef(newNoteSaveProgress());

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!body.trim()) {
      setError("Describe what happened.");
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
    if (saveError) {
      setPending(false);
      setError(saveError);
      return;
    }

    progressRef.current = newNoteSaveProgress();
    setBody("");
    setFiles([]);
    setRating(5);
    setPending(false);
    router.refresh();
  }

  const title = isOwner ? "Add another note" : "Add a note";

  return (
    <MobileDisclosure label={title}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="add-note-body">What happened?</Label>
              <Textarea
                id="add-note-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={4}
              />
            </div>
            <RatingPicker label="Rating" value={rating} onChange={setRating} />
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
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Spinner />
                  Saving…
                </>
              ) : (
                "Publish note"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </MobileDisclosure>
  );
}

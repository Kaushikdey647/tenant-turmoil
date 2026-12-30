"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  newNoteSaveProgress,
  saveNoteWithImages,
  type NoteSaveProgress,
} from "@/lib/data/save-note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddressTypeahead } from "@/components/address-typeahead";
import type { PlaceSuggestion } from "@/lib/places/types";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  focusRatingPicker,
  RATING_REQUIRED,
  RatingPicker,
} from "@/components/rating-picker";
import { Separator } from "@/components/ui/separator";

type DraftNote = {
  id: string;
  body: string;
  /** Null until the person chooses. */
  rating: number | null;
  files: File[];
  progress: NoteSaveProgress;
};

function newDraftNote(): DraftNote {
  return {
    id: crypto.randomUUID(),
    body: "",
    rating: null,
    files: [],
    progress: newNoteSaveProgress(),
  };
}

function noteNeedsSave(n: DraftNote): boolean {
  return n.body.trim().length > 0 || n.files.length > 0;
}

function isRated(n: DraftNote): n is DraftNote & { rating: number } {
  return n.rating !== null;
}

export function PropertySetupForm() {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<PlaceSuggestion | null>(null);
  const [notes, setNotes] = useState<DraftNote[]>([newDraftNote()]);
  const [error, setError] = useState<string | null>(null);
  const [showRatingErrors, setShowRatingErrors] = useState(false);
  const [pending, setPending] = useState(false);
  /** Set once the listing exists, so a retry resumes instead of listing it twice. */
  const [savedPropertyId, setSavedPropertyId] = useState<string | null>(null);

  function updateNote(id: string, patch: Partial<DraftNote>) {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    );
  }

  function addNoteBlock() {
    setNotes((prev) => [...prev, newDraftNote()]);
  }

  function removeNoteBlock(id: string) {
    setNotes((prev) => (prev.length <= 1 ? prev : prev.filter((n) => n.id !== id)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setShowRatingErrors(false);

    const trimmedAddress = address.trim();
    if (!trimmedAddress) {
      setError("Add your property address.");
      return;
    }
    if (!selectedPlace || trimmedAddress !== selectedPlace.label.trim()) {
      setError("Choose a suggestion or pin your address on the map.");
      return;
    }

    const started = notes.filter(noteNeedsSave);
    const unrated = started.find((n) => !isRated(n));
    if (unrated) {
      setShowRatingErrors(true);
      focusRatingPicker(`rating-${unrated.id}`);
      return;
    }
    const toSave = started.filter(isRated);
    for (const n of toSave) {
      if (!n.body.trim()) {
        setError("Add text for each note that has photos.");
        return;
      }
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

    let propertyId = savedPropertyId;
    if (!propertyId) {
      const { data: property, error: pErr } = await supabase
        .from("properties")
        .insert({
          owner_id: user.id,
          address: trimmedAddress,
          city: "Bengaluru",
          latitude: selectedPlace.latitude,
          longitude: selectedPlace.longitude,
          osm_id: selectedPlace.kind === "photon" ? selectedPlace.osmId : null,
          osm_type: selectedPlace.kind === "photon" ? selectedPlace.osmType : null,
          location_source: selectedPlace.kind === "photon" ? "photon" : "map",
        })
        .select("id")
        .single();

      if (pErr || !property) {
        setPending(false);
        setError(pErr?.message ?? "Could not save property.");
        return;
      }
      propertyId = property.id as string;
      setSavedPropertyId(propertyId);
    }

    for (const n of toSave) {
      const saveError = await saveNoteWithImages(
        supabase,
        { propertyId, userId: user.id, body: n.body, rating: n.rating, files: n.files },
        n.progress,
      );
      if (saveError) {
        setPending(false);
        setError(`Your listing is saved, but a note is not: ${saveError}`);
        return;
      }
    }

    setPending(false);
    router.refresh();
    router.push(`/properties/${propertyId}`);
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="mx-auto flex w-full max-w-2xl flex-col gap-5 md:gap-8"
    >
      <Card className="relative z-10 overflow-visible">
        <CardHeader>
          <CardTitle>Property</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <AddressTypeahead
            id="address"
            label="Address in Bengaluru"
            value={address}
            onValueChange={setAddress}
            selectedPlace={selectedPlace}
            onSelectedPlaceChange={setSelectedPlace}
            placeholder="Start typing a street or neighbourhood…"
            required
            disabled={pending || savedPropertyId !== null}
          />
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Turmoil notes</h2>
          <p className="text-sm text-muted-foreground">
            Add one or more notes: what went wrong, how you rated the place for
            that issue, and optional photos.
          </p>
        </div>

        {notes.map((n, index) => (
          <Card key={n.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Note {index + 1}</CardTitle>
              {notes.length > 1 && !savedPropertyId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeNoteBlock(n.id)}
                >
                  Remove
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor={`body-${n.id}`}>What happened?</Label>
                <Textarea
                  id={`body-${n.id}`}
                  value={n.body}
                  onChange={(e) => updateNote(n.id, { body: e.target.value })}
                  placeholder="Leak in the monsoon, daily power cuts, …"
                  rows={4}
                />
              </div>
              <RatingPicker
                id={`rating-${n.id}`}
                label="Rating for this note"
                value={n.rating}
                onChange={(rating) => updateNote(n.id, { rating })}
                error={
                  showRatingErrors && noteNeedsSave(n) && !isRated(n)
                    ? RATING_REQUIRED
                    : null
                }
              />
              <div className="flex flex-col gap-2">
                <Label htmlFor={`files-${n.id}`}>Photos</Label>
                <Input
                  id={`files-${n.id}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={(e) => {
                    const list = e.target.files;
                    const files = list ? Array.from(list) : [];
                    updateNote(n.id, { files });
                  }}
                />
                {n.files.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {n.files.length} file(s) selected
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}

        <Button type="button" variant="outline" onClick={addNoteBlock}>
          Add another note
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Separator />

      <Button type="submit" size="lg" disabled={pending} className="w-full md:w-auto">
        {pending ? (
          <>
            <Spinner />
            Saving…
          </>
        ) : (
          "Save property"
        )}
      </Button>
    </form>
  );
}

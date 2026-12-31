"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { hasReviewText, type ReviewDraft } from "@/lib/data/review";
import { newNoteSaveProgress, saveNoteWithImages } from "@/lib/data/save-note";
import { saveNoteDraft } from "@/lib/note-draft";
import {
  findReviewProblem,
  focusReviewProblem,
  ReviewFields,
  type ReviewProblem,
} from "@/components/review-fields";
import { Button } from "@/components/ui/button";
import { AddressTypeahead } from "@/components/address-typeahead";
import type { PlaceSuggestion } from "@/lib/places/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";

const FIELDS_ID = "review";

export function PropertySetupForm() {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<PlaceSuggestion | null>(null);
  const [review, setReview] = useState<ReviewDraft>({
    good: "",
    bad: "",
    rating: null,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<ReviewProblem | null>(null);
  const [pending, setPending] = useState(false);
  /** Set once the listing exists, so a retry resumes instead of listing it twice. */
  const [savedPropertyId, setSavedPropertyId] = useState<string | null>(null);
  const progressRef = useRef(newNoteSaveProgress());

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setProblem(null);

    const trimmedAddress = address.trim();
    if (!trimmedAddress) {
      setError("Add your property address.");
      return;
    }
    if (!selectedPlace || trimmedAddress !== selectedPlace.label.trim()) {
      setError("Choose a suggestion or pin your address on the map.");
      return;
    }

    // The review is optional, but once started it has to be complete.
    const hasReview = hasReviewText(review) || files.length > 0;
    const found = hasReview ? findReviewProblem(review) : null;
    if (found) {
      setProblem(found);
      focusReviewProblem(FIELDS_ID, found);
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

    if (hasReview && review.rating !== null) {
      const saveError = await saveNoteWithImages(
        supabase,
        { propertyId, userId: user.id, ...review, rating: review.rating, files },
        progressRef.current,
      );
      if (saveError?.alreadyReviewed) {
        // An earlier attempt did save. The property page compares the two.
        saveNoteDraft(propertyId, review);
      } else if (saveError) {
        setPending(false);
        setError(`Your listing is saved, but your review is not: ${saveError.message}`);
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

      <Card>
        <CardHeader>
          <CardTitle>Your review (optional)</CardTitle>
        </CardHeader>
        <CardContent>
          <ReviewFields
            id={FIELDS_ID}
            value={review}
            onChange={setReview}
            problem={problem}
            photos={{ files, onFilesChange: setFiles }}
          />
        </CardContent>
      </Card>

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

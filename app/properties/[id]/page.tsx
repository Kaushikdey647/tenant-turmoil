import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  PROPERTY_COLUMNS,
  type PropertyRatingStatsRow,
  type PropertyRow,
} from "@/lib/data/properties";
import { REVIEW_COLUMNS, type Review } from "@/lib/data/review";
import { publicNoteImageUrl } from "@/lib/storage/note-image-url";
import { formatNoteDate } from "@/lib/format-date";
import { ImageCarousel } from "@/components/image-carousel";
import { ReviewText } from "@/components/review-text";
import { RatingBreakdown } from "./rating-breakdown";
import { ReviewSection } from "./review-section";
import { EditPropertyAddressSection } from "./edit-property-address";
import { StarIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PropertyDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: property, error: pErr } = await supabase
    .from("properties")
    .select(PROPERTY_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (pErr || !property) {
    notFound();
  }

  const row = property as PropertyRow;

  const { data: statsRaw } = await supabase
    .from("property_rating_stats")
    .select("*")
    .eq("property_id", id)
    .maybeSingle();

  const stats = statsRaw as PropertyRatingStatsRow | null;

  const [
    { data: notesRaw, error: notesError },
    { data: earlierRaw, error: earlierError },
    { data: myReviewId, error: myReviewError },
  ] = await Promise.all([
    supabase
      .from("property_notes")
      .select(REVIEW_COLUMNS)
      .eq("property_id", id)
      .order("created_at", { ascending: false }),
    supabase.rpc("earlier_notes", { p_property_id: id }),
    supabase.rpc("my_review_id", { p_property_id: id }),
  ]);
  if (notesError) console.error("property_notes:", notesError);
  if (earlierError) console.error("earlier_notes:", earlierError);
  if (myReviewError) console.error("my_review_id:", myReviewError);

  const notes = ((notesRaw ?? []) as Review[]).map((n) => ({
    ...n,
    note_images: [...n.note_images].sort((a, b) => a.sort_order - b.sort_order),
  }));
  const reviews = notes.filter((n) => n.is_current);
  const reviewIdByNote = new Map(
    ((earlierRaw ?? []) as { note_id: string; review_id: string }[]).map((e) => [
      e.note_id,
      e.review_id,
    ]),
  );
  const myReview = reviews.find((n) => n.id === myReviewId) ?? null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: accessRaw, error: accessError } = await supabase
    .rpc("property_access", { p_property_id: id })
    .maybeSingle();
  if (accessError) console.error("property_access:", accessError);
  const access = accessRaw as { can_edit: boolean } | null;
  const canEdit = access?.can_edit ?? false;

  const heroUrls = notes.flatMap((n) =>
    n.note_images.map((img) => publicNoteImageUrl(img.storage_path)),
  );

  const avgLabel =
    stats?.avg_rating != null && stats.note_count > 0
      ? `${Number(stats.avg_rating).toFixed(1)} average (${stats.note_count} ${stats.note_count === 1 ? "review" : "reviews"})`
      : "No ratings yet";

  return (
    <div className="flex flex-1 flex-col bg-background px-4 py-5 md:py-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 md:gap-8">
        <div className="flex flex-col gap-2">
          <Button variant="ghost" size="sm" className="hidden w-fit px-0 md:inline-flex" asChild>
            <Link href="/">← All properties</Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight leading-snug md:text-3xl">
            {row.address}
          </h1>
          <p className="text-sm text-muted-foreground">{row.city}</p>
          <Badge variant="secondary" className="h-7 w-fit px-3 text-sm md:h-5 md:px-2 md:text-xs">
            {stats && stats.note_count > 0 ? (
              <StarIcon aria-hidden className="fill-star text-star" />
            ) : null}
            {avgLabel}
          </Badge>
        </div>

        {user ? null : (
          <ReviewSection propertyId={row.id} signedIn={false} review={null} />
        )}

        {heroUrls.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Photos</h2>
            <ImageCarousel urls={heroUrls} alt={`Photos for ${row.address}`} />
          </section>
        ) : null}

        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Rating breakdown</h2>
          <RatingBreakdown stats={stats} />
        </section>

        {canEdit ? (
          <EditPropertyAddressSection
            key={row.address}
            propertyId={row.id}
            initialAddress={row.address}
          />
        ) : null}

        {user ? (
          <ReviewSection propertyId={row.id} signedIn review={myReview} />
        ) : null}

        <Separator />

        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Reviews</h2>
          {reviews.length === 0 ? (
            <p className="text-muted-foreground">No reviews yet.</p>
          ) : (
            <div className="flex flex-col gap-3 md:gap-6">
              {reviews.map((review) => {
                const earlier = notes.filter(
                  (n) => reviewIdByNote.get(n.id) === review.id,
                );
                return (
                  <div key={review.id} className="flex flex-col gap-3">
                    <ReviewCard review={review} address={row.address} />
                    {earlier.map((note) => (
                      <div key={note.id} className="ml-4 md:ml-8">
                        <ReviewCard review={note} address={row.address} />
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ReviewCard({ review, address }: { review: Review; address: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-1.5 text-base font-medium">
          <StarIcon aria-hidden className="size-4 fill-star text-star" />
          {review.rating} / 5
          {review.is_current ? null : (
            <Badge variant="outline" className="ml-1">
              Earlier note
            </Badge>
          )}
        </CardTitle>
        <span className="text-xs text-muted-foreground">
          {formatNoteDate(review.created_at)}
        </span>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ReviewText good={review.good} bad={review.bad} body={review.body} />
        {review.note_images.length > 0 ? (
          <ImageCarousel
            urls={review.note_images.map((img) =>
              publicNoteImageUrl(img.storage_path),
            )}
            alt={`Review photos for ${address}`}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

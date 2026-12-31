import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  PROPERTY_COLUMNS,
  type PropertyRatingStatsRow,
  type PropertyRow,
} from "@/lib/data/properties";
import { publicNoteImageUrl } from "@/lib/storage/note-image-url";
import { formatNoteDate } from "@/lib/format-date";
import { ImageCarousel } from "@/components/image-carousel";
import { RatingBreakdown } from "./rating-breakdown";
import { AddNoteSection } from "./add-note-section";
import { EditPropertyAddressSection } from "./edit-property-address";
import { StarIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";

type NoteImageRow = {
  id: string;
  storage_path: string;
  sort_order: number;
};

type NoteRow = {
  id: string;
  body: string;
  rating: number;
  created_at: string;
  note_images: NoteImageRow[] | null;
};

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

  const { data: notesRaw } = await supabase
    .from("property_notes")
    .select(
      `
      id,
      body,
      rating,
      created_at,
      note_images (
        id,
        storage_path,
        sort_order
      )
    `,
    )
    .eq("property_id", id)
    .order("created_at", { ascending: false });

  const notes = (notesRaw ?? []) as NoteRow[];

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: accessRaw, error: accessError } = await supabase
    .rpc("property_access", { p_property_id: id })
    .maybeSingle();
  if (accessError) console.error("property_access:", accessError);
  const access = accessRaw as { is_owner: boolean; can_edit: boolean } | null;
  const isOwner = access?.is_owner ?? false;
  const canEdit = access?.can_edit ?? false;

  const sortedNotes = notes.map((n) => ({
    ...n,
    note_images: [...(n.note_images ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
  }));

  const heroUrls = sortedNotes.flatMap((n) =>
    n.note_images.map((img) => publicNoteImageUrl(img.storage_path)),
  );

  const avgLabel =
    stats?.avg_rating != null && stats.note_count > 0
      ? `${Number(stats.avg_rating).toFixed(1)} average (${stats.note_count} ${stats.note_count === 1 ? "note" : "notes"})`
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

        {user ? null : <AddNoteSection propertyId={row.id} signedIn={false} />}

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
          <AddNoteSection propertyId={row.id} signedIn isOwner={isOwner} />
        ) : null}

        <Separator />

        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Notes</h2>
          {sortedNotes.length === 0 ? (
            <p className="text-muted-foreground">No notes yet.</p>
          ) : (
            <div className="flex flex-col gap-3 md:gap-6">
              {sortedNotes.map((n) => {
                const urls = n.note_images.map((img) =>
                  publicNoteImageUrl(img.storage_path),
                );
                return (
                  <Card key={n.id}>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-1.5 text-base font-medium">
                        <StarIcon aria-hidden className="size-4 fill-star text-star" />
                        {n.rating} / 5
                      </CardTitle>
                      <span className="text-xs text-muted-foreground">
                        {formatNoteDate(n.created_at)}
                      </span>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">
                        {n.body}
                      </p>
                      {urls.length > 0 ? (
                        <ImageCarousel
                          urls={urls}
                          alt={`Note images for ${row.address}`}
                        />
                      ) : null}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

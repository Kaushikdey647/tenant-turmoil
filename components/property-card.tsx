import Link from "next/link";
import { StarIcon } from "lucide-react";
import type { PropertyListItem } from "@/lib/data/properties";
import { Badge } from "@/components/ui/badge";

export function PropertyCard({ property }: { property: PropertyListItem }) {
  const avg = property.stats?.avg_rating;
  const count = property.stats?.note_count ?? 0;
  const rated = avg != null && !Number.isNaN(Number(avg));

  return (
    <Link
      href={`/properties/${property.id}`}
      className="flex min-h-18 items-center gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10 transition-colors outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 text-[0.9375rem] leading-snug font-medium">
          {property.address}
        </span>
        <span className="text-xs text-muted-foreground">
          {count === 0 ? "No reviews yet" : `${count} ${count === 1 ? "review" : "reviews"}`}
        </span>
      </span>
      {rated ? (
        <Badge variant="secondary" className="h-7 px-2.5 text-sm tabular-nums">
          <StarIcon aria-hidden className="fill-star text-star" />
          <span className="sr-only">Average rating </span>
          {Number(avg).toFixed(1)}
        </Badge>
      ) : null}
    </Link>
  );
}

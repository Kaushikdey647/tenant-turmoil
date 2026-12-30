import { StarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export const RATING_REQUIRED = "Choose a rating from 1 to 5";

/** Moves focus to a picker, so an unanswered rating is easy to find and fix. */
export function focusRatingPicker(id: string) {
  document.getElementById(id)?.querySelector("button")?.focus();
}

export function RatingPicker({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  /** Null until the person chooses. */
  value: number | null;
  onChange: (rating: number) => void;
  error?: string | null;
}) {
  return (
    <div
      id={id}
      role="group"
      aria-label={label}
      aria-describedby={error ? `${id}-scale ${id}-error` : `${id}-scale`}
      className="flex flex-col gap-2"
    >
      <span className="text-sm font-medium">{label}</span>
      <div className="grid grid-cols-5 gap-2 md:flex md:gap-1">
        {[1, 2, 3, 4, 5].map((r) => (
          <Button
            key={r}
            type="button"
            aria-pressed={value === r}
            variant="outline"
            className="gap-1 px-0 text-base aria-pressed:border-star aria-pressed:bg-star/15 aria-pressed:font-semibold md:w-12 md:px-0 md:text-sm"
            onClick={() => onChange(r)}
          >
            {r}
            <StarIcon
              aria-hidden
              className={
                value !== null && r <= value
                  ? "fill-star text-star"
                  : "text-muted-foreground/60"
              }
            />
          </Button>
        ))}
      </div>
      <p
        id={`${id}-scale`}
        className="flex justify-between text-xs text-muted-foreground md:w-64"
      >
        <span>1 = avoid</span> <span>5 = great</span>
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

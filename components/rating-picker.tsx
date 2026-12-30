import { StarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RatingPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (rating: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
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
              className={r <= value ? "fill-star text-star" : "text-muted-foreground/60"}
            />
          </Button>
        ))}
      </div>
    </div>
  );
}

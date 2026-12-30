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
            variant={value === r ? "default" : "outline"}
            className="text-base md:w-9 md:text-sm"
            onClick={() => onChange(r)}
          >
            {r}
          </Button>
        ))}
      </div>
    </div>
  );
}

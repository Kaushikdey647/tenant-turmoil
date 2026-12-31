import { ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The words of a review. Older free text is shown as it is, without headings. */
export function ReviewText({
  good,
  bad,
  body,
  stacked = false,
}: {
  good: string;
  bad: string;
  body?: string;
  /** Keep good above bad on wide screens too, for narrow places. */
  stacked?: boolean;
}) {
  const sides = [
    { label: "Good", text: good, Icon: ThumbsUpIcon },
    { label: "Bad", text: bad, Icon: ThumbsDownIcon },
  ].filter(({ text }) => text.trim());

  return (
    <>
      {sides.length > 0 ? (
        <div
          className={cn(
            "grid gap-4",
            !stacked && sides.length > 1 && "md:grid-cols-2",
          )}
        >
          {sides.map(({ label, text, Icon }) => (
            <div key={label} className="flex min-w-0 flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                {label}
              </h3>
              <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                {text}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      {body?.trim() ? (
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
          {body}
        </p>
      ) : null}
    </>
  );
}

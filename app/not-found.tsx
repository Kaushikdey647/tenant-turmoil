import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="max-w-sm text-muted-foreground">
        This listing may have been removed, or the link is wrong.
      </p>
      <Button size="lg" asChild>
        <Link href="/properties">Browse properties</Link>
      </Button>
    </div>
  );
}

import Link from "next/link";
import { PropertySearchForm } from "@/components/property-search-form";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:py-16">
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance text-foreground md:text-5xl">
          Know the flat before you pay the deposit
        </h1>
        <div className="flex max-w-2xl flex-col gap-4">
          <PropertySearchForm idPrefix="home-search" />
          <div className="flex flex-col gap-2 md:flex-row md:gap-3">
            <Button asChild variant="outline" size="lg">
              <Link href="/properties">Browse</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/properties/new">Lived somewhere? Review it</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

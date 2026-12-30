import { createClient } from "@/lib/supabase/server";
import {
  PROPERTIES_PAGE_SIZE,
  fetchPropertiesPage,
} from "@/lib/data/properties";
import { parseResultsView } from "@/lib/results-view";
import { PropertyResults } from "@/components/property-results";

type Props = {
  searchParams: Promise<{ view?: string | string[] }>;
};

export default async function Home({ searchParams }: Props) {
  const { view } = await searchParams;
  const supabase = await createClient();
  const items = await fetchPropertiesPage(supabase, 0);

  return (
    <main className="flex flex-1 flex-col bg-background px-4 py-5 md:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 md:gap-10">
        <h1 className="max-w-3xl font-display text-4xl leading-[1.1] tracking-tight text-balance italic md:text-6xl">
          Know the flat before you pay the deposit
        </h1>
        <PropertyResults
          initialItems={items}
          initialHasMore={items.length === PROPERTIES_PAGE_SIZE}
          initialView={parseResultsView(view)}
          emptyMessage="No properties yet. Be the first to list yours."
        />
      </div>
    </main>
  );
}

import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/next-path";
import { createClient } from "@/lib/supabase/server";
import { PropertySetupForm } from "./property-setup-form";

export default async function NewPropertyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(loginHref("/properties/new"));
  }

  return (
    <div className="flex flex-1 flex-col bg-background px-4 py-5 md:py-10">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 md:gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Add your property
          </h1>
          <p className="text-sm text-muted-foreground md:text-base">
            List where you rent in Bengaluru and tell the next tenant what it is
            really like.
          </p>
        </div>
        <PropertySetupForm />
      </div>
    </div>
  );
}

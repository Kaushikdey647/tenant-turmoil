"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** On phones, keeps a form behind a button so the reviews stay near the top. */
export function FormDisclosure({
  label,
  variant = "default",
  defaultOpen = false,
  collapseOnDesktop = false,
  children,
}: {
  label: string;
  variant?: "default" | "outline";
  defaultOpen?: boolean;
  /** Keep the form behind the button on wide screens as well. */
  collapseOnDesktop?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <>
      {open ? null : (
        <Button
          type="button"
          size="lg"
          variant={variant}
          className={cn("w-full", collapseOnDesktop ? "md:w-fit" : "md:hidden")}
          onClick={() => setOpen(true)}
        >
          {label}
        </Button>
      )}
      <div
        className={open ? undefined : cn("hidden", !collapseOnDesktop && "md:block")}
      >
        {children}
      </div>
    </>
  );
}

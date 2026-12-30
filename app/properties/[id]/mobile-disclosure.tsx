"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** On phones, keeps a form behind a button so the notes stay near the top. */
export function MobileDisclosure({
  label,
  variant = "default",
  children,
}: {
  label: string;
  variant?: "default" | "outline";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open ? null : (
        <Button
          type="button"
          size="lg"
          variant={variant}
          className="w-full md:hidden"
          onClick={() => setOpen(true)}
        >
          {label}
        </Button>
      )}
      <div className={open ? undefined : "hidden md:block"}>{children}</div>
    </>
  );
}

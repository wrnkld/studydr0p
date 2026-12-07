import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/** The only page-width and horizontal-gutter boundary, including participant links. */
export function LayoutContainer({
  as: Element = "div",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: "div" | "main" }) {
  return <Element className={cn("mx-auto w-full max-w-[1200px] px-4 md:px-8", className)} {...props} />;
}
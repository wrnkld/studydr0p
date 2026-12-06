import { forwardRef } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Named, keyboard-accessible secondary action with the same tooltip everywhere. */
export const IconButton = forwardRef<HTMLButtonElement, ButtonProps & { label: string }>(
  ({ label, children, ...props }, ref) => <Tooltip>
    <TooltipTrigger asChild>
      <span className="inline-flex shrink-0">
        <Button ref={ref} variant="ghost" size="icon" aria-label={label} {...props}>{children}</Button>
      </span>
    </TooltipTrigger>
    <TooltipContent side="bottom">{label}</TooltipContent>
  </Tooltip>,
);
IconButton.displayName = "IconButton";
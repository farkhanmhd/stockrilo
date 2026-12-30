import { ArrowLeft02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { LinkProps } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

interface BackButtonProps {
  "aria-label": string;
  className?: string;
  to: LinkProps["to"];
}

export function BackButton({
  "aria-label": ariaLabel,
  className,
  to,
}: BackButtonProps) {
  return (
    <Button
      aria-label={ariaLabel}
      className={className}
      nativeButton={false}
      render={<Link to={to} />}
      size="icon-sm"
      variant="ghost"
    >
      <HugeiconsIcon
        aria-hidden="true"
        className="size-4.5"
        icon={ArrowLeft02Icon}
        strokeWidth={1.8}
      />
    </Button>
  );
}

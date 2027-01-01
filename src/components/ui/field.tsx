import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export { Label as FieldLabel } from "./label";

export function Field({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
      data-slot="field"
      {...props}
    />
  );
}

interface FieldErrorProps extends ComponentProps<"div"> {
  errors: readonly (string | undefined)[];
}
export function FieldError({ errors, className, ...props }: FieldErrorProps) {
  const messages = Array.from(new Set(errors.filter(Boolean)));
  return (
    <div
      className={cn("text-destructive text-sm empty:hidden", className)}
      data-slot="field-error"
      role={messages.length ? "alert" : undefined}
      {...props}
    >
      {messages.map((message) => (
        <div key={message}>{message}</div>
      ))}
    </div>
  );
}

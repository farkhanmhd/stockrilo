import { cn } from "@/lib/utils";

interface DataTableToolbarProps {
  children?: React.ReactNode;
  className?: string;
}

export const DataTableToolbar = ({
  children,
  className,
}: DataTableToolbarProps) => (
  <div
    className={cn(
      "bg-background flex min-h-14 items-center border-t px-4 py-2 sm:border-t-0 sm:border-b",
      className
    )}
    data-slot="data-table-toolbar"
  >
    <div className="min-w-0 flex-1" data-slot="data-table-toolbar-content">
      {children}
    </div>
  </div>
);

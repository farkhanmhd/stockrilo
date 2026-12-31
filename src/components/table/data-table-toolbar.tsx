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
    className={cn("flex items-center gap-3", className)}
    data-slot="data-table-toolbar"
  >
    <div className="flex-1" data-slot="data-table-toolbar-content">
      {children}
    </div>
  </div>
);

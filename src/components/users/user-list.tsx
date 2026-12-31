import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { useTable } from "@tanstack/react-table";
import type { PropsWithChildren } from "react";
import { createContext, use } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsGroup,
  SettingsRow,
} from "@/components/commons/settings/settings-group";
import { DataTableProvider } from "@/components/table/context";
import { DataTable } from "@/components/table/data-table";
import type { DataTableFeatures } from "@/components/table/data-table-features";
import { features } from "@/components/table/data-table-features";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useUsers } from "@/modules/users/hooks/use-users";
import type { User } from "@/modules/users/users.client";

const empty: User[] = [];
const whitespace = /\s+/u;
function initials(name: string) {
  const parts = name.trim().split(whitespace);
  const first = Array.from(parts[0] ?? "")[0] ?? "";
  const last = parts.length > 1 ? Array.from(parts.at(-1) ?? "")[0] : "";
  return (first + (last ?? "")).toLocaleUpperCase();
}
function getRowId(user: User) {
  return user.id;
}

const columns: ColumnDef<DataTableFeatures, User>[] = [
  { accessorKey: "fullName" },
  { accessorKey: "username" },
];

function useDirectory() {
  const result = useUsers();
  const data = result?.status === "ok" ? result.data : empty;
  const table = useTable({
    columns,
    data,
    features,
    getRowId,
    initialState: { sorting: [{ id: "fullName", desc: false }] },
    autoResetPageIndex: true,
    globalFilterFn: "includesString",
  });
  const total = table.getFilteredRowModel().rows.length;
  const { rows } = table.getRowModel();
  return { rows, total, table, status: result?.status };
}
const DirectoryContext = createContext<ReturnType<typeof useDirectory> | null>(
  null
);
function useList() {
  const list = use(DirectoryContext);
  if (!list) {
    throw new Error("UserList requires UserList.Root");
  }
  return list;
}
function Root({ children }: PropsWithChildren) {
  const list = useDirectory();
  return (
    <DirectoryContext value={list}>
      <DataTableProvider
        isLoading={list.status === undefined}
        table={list.table}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-4 md:px-6">
          {children}
        </div>
      </DataTableProvider>
    </DirectoryContext>
  );
}
function Toolbar({ children }: PropsWithChildren) {
  return <div className="flex min-w-0 items-center gap-3">{children}</div>;
}
function Search() {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 flex-1">
      <DataTable.Search
        className="[&>input]:rounded-full"
        placeholder={t("pages.users.search")}
      />
    </div>
  );
}

function UserRow({ user }: { user: User }) {
  return (
    <Link
      className="hover:bg-foreground/5 focus-visible:ring-ring block transition-colors first:rounded-t-2xl last:rounded-b-2xl focus-visible:ring-2 focus-visible:ring-inset"
      params={{ userId: user.id }}
      to="/app/users/$userId"
    >
      <SettingsRow className="gap-3">
        <Avatar aria-hidden="true">
          <AvatarFallback className="bg-primary text-primary-foreground">
            {initials(user.fullName)}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">
          {user.fullName}
        </span>
        <HugeiconsIcon
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0"
          icon={ArrowRight01Icon}
          strokeWidth={1.8}
        />
      </SettingsRow>
    </Link>
  );
}
function Rows() {
  const { t } = useTranslation();
  const { rows, status } = useList();
  if (status === "storageError") {
    return <p role="alert">{t("pages.users.errors.storageError")}</p>;
  }
  if (status === undefined) {
    return (
      <SettingsGroup aria-busy="true">
        <SettingsRow className="justify-start gap-3">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 w-36" />
        </SettingsRow>
      </SettingsGroup>
    );
  }
  if (!rows.length) {
    return (
      <p
        className="text-muted-foreground py-6 text-center text-sm"
        role="status"
      >
        {t("pages.users.empty")}
      </p>
    );
  }
  return (
    <SettingsGroup>
      {rows.map((row) => (
        <UserRow key={row.id} user={row.original} />
      ))}
    </SettingsGroup>
  );
}
function Pagination() {
  const { total } = useList();
  if (total <= 10) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <DataTable.RowLimit />
      <DataTable.Pagination />
    </div>
  );
}
export const UserList = { Root, Toolbar, Search, Rows, Pagination };

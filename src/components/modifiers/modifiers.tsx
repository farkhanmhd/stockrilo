import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsRow } from "@/components/commons/settings/settings-group";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type { ModifierGroup } from "@/modules/modifiers/modifiers.client";

interface LibraryProps {
  failed: boolean;
  groups: ModifierGroup[] | undefined;
  retry: () => void;
}

interface ModifiersProps extends LibraryProps {
  initialSearch: string | undefined;
  onOpen: (search: string) => void;
}

function GroupList({
  groups,
  failed,
  retry,
  search,
}: LibraryProps & { search: string }) {
  const { t } = useTranslation();
  if (failed) {
    return (
      <div className="flex items-center gap-3">
        <p role="alert">{t("pages.modifiers.loadError")}</p>
        <Button onClick={retry} type="button" variant="outline">
          {t("pages.modifiers.retry")}
        </Button>
      </div>
    );
  }
  if (!groups) {
    return (
      <SettingsRow>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-24" />
      </SettingsRow>
    );
  }
  const query = search.trim().toLowerCase();
  const matches = query
    ? groups.filter((group) => group.name.toLowerCase().includes(query))
    : groups;
  if (matches.length === 0) {
    return (
      <p className="text-muted-foreground p-5 text-center text-sm">
        {t(
          groups.length === 0
            ? "pages.modifiers.empty"
            : "pages.modifiers.noResults"
        )}
      </p>
    );
  }
  return (
    <ul className="bg-accent text-card-foreground divide-y rounded-2xl">
      {matches.map((group) => (
        <li key={group.id}>
          <SettingsRow className="flex-wrap gap-y-1 text-sm">
            <span className="font-medium wrap-anywhere">{group.name}</span>
            <span className="text-muted-foreground shrink-0 text-sm">
              {t(`pages.modifiers.${group.selection}`)} ·{" "}
              {t(
                group.required
                  ? "pages.modifiers.required"
                  : "pages.modifiers.optional"
              )}
            </span>
          </SettingsRow>
        </li>
      ))}
    </ul>
  );
}

export function ModifiersView({
  initialSearch,
  onOpen,
  ...library
}: ModifiersProps) {
  const restoreFocus = useCallback(
    (link: HTMLAnchorElement | null) => {
      if (initialSearch !== undefined) {
        link?.focus();
      }
    },
    [initialSearch]
  );
  const [search, setSearch] = useState(initialSearch ?? "");
  const rememberSearch = useCallback(() => onOpen(search), [onOpen, search]);
  const { onFieldChange } = useFieldOnChange();
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-4 md:px-6">
      <div className="flex items-center gap-2">
        <Input
          aria-label={t("pages.modifiers.search")}
          className="h-10 min-w-0 flex-1 rounded-full"
          onChange={onFieldChange(setSearch)}
          placeholder={t("pages.modifiers.search")}
          type="search"
          value={search}
        />
        <Link
          aria-label={t("pages.modifiers.newGroup")}
          className={buttonVariants({ size: "lg" })}
          onClick={rememberSearch}
          ref={restoreFocus}
          title={t("pages.modifiers.newGroup")}
          to="/app/modifiers/new"
        >
          <HugeiconsIcon aria-hidden="true" icon={Add01Icon} />
          <span>{t("pages.modifiers.group")}</span>
        </Link>
      </div>
      <GroupList {...library} search={search} />
    </div>
  );
}

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsGroup,
  SettingsRow,
  SettingsRowValue,
  SettingsSection,
  SettingsSectionTitle,
} from "@/components/commons/settings/settings-group";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/modules/users/users.client";
import { UserStatus } from "./user-status";

function AccountRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <SettingsRow>
      <span className="shrink-0 text-sm">{label}</span>
      <SettingsRowValue className="wrap-anywhere">
        {children ?? <Skeleton className="h-5 w-24" />}
      </SettingsRowValue>
    </SettingsRow>
  );
}
export function AccountInformation({ user }: { user?: User }) {
  const { t } = useTranslation();
  return (
    <SettingsSection>
      <SettingsSectionTitle>{t("pages.users.account")}</SettingsSectionTitle>
      <SettingsGroup>
        <AccountRow label={t("pages.users.fullName")}>
          {user?.fullName}
        </AccountRow>
        <AccountRow label={t("components.auth.username")}>
          {user?.username}
        </AccountRow>
        <AccountRow label={t("pages.users.role")}>
          {user ? t(`pages.users.roles.${user.role}`) : null}
        </AccountRow>
        <AccountRow label={t("pages.users.status")}>
          {user ? <UserStatus active={user.active} /> : null}
        </AccountRow>
        <AccountRow label={t("pages.users.pin")}>
          {user
            ? t(user.hasPin ? "pages.users.configured" : "pages.users.pending")
            : null}
        </AccountRow>
      </SettingsGroup>
    </SettingsSection>
  );
}

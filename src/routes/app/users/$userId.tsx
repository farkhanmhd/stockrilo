import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountInformation } from "@/components/users/account-information";
import { UserActions } from "@/components/users/user-actions";
import { EditUserDialog } from "@/components/users/user-dialog";
import { useUser } from "@/modules/users/hooks/use-users";

function UserDetail() {
  const { userId } = Route.useParams();
  const result = useUser(userId);
  const { t } = useTranslation();
  const user = result?.status === "ok" ? result.data : undefined;
  const error = result && result.status !== "ok" ? result.status : undefined;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-3">
      <header className="flex items-center gap-2">
        <Button
          aria-label={t("pages.users.back")}
          nativeButton={false}
          render={<Link to="/app/users" />}
          size="icon"
          variant="secondary"
        >
          <HugeiconsIcon aria-hidden="true" icon={ArrowLeft01Icon} />
        </Button>
        {error ? (
          <p role="alert">{t(`pages.users.errors.${error}`)}</p>
        ) : (
          <h1 className="min-w-0 flex-1 text-xl font-semibold wrap-anywhere">
            {user?.fullName ?? <Skeleton className="h-7 w-44 max-w-full" />}
          </h1>
        )}
        {error ? null : <EditUserDialog key={userId} user={user} />}
      </header>
      {error ? null : (
        <>
          <AccountInformation user={user} />
          <UserActions key={userId} user={user} />
        </>
      )}
    </div>
  );
}
export const Route = createFileRoute("/app/users/$userId")({
  component: UserDetail,
});

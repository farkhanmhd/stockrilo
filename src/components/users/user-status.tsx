import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

export function UserStatus({ active }: { active: boolean }) {
  const { t } = useTranslation();
  return (
    <Badge variant={active ? "default" : "secondary"}>
      {t(active ? "pages.users.active" : "pages.users.inactive")}
    </Badge>
  );
}

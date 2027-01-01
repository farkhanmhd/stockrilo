import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useCallback } from "react";
import { ModifierGroupForm } from "@/components/modifiers/modifier-group-form";
import { useModifierSearch } from "@/components/modifiers/modifier-search";

function NewModifierGroupPage() {
  const { sessionId } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const [search, setSearch] = useModifierSearch();
  const cancel = useCallback(async () => {
    if (search !== undefined && router.history.canGoBack()) {
      router.history.back();
      return;
    }
    await navigate({ to: "/app/modifiers", replace: true });
  }, [navigate, router, search]);
  const created = useCallback(async () => {
    setSearch("");
    await cancel();
  }, [setSearch, cancel]);
  return (
    <div className="mx-auto w-full max-w-3xl py-4 md:px-6">
      <ModifierGroupForm
        key={sessionId}
        onClose={cancel}
        onCreated={created}
        sessionId={sessionId}
      />
    </div>
  );
}
export const Route = createFileRoute("/app/modifiers/new")({
  component: NewModifierGroupPage,
});

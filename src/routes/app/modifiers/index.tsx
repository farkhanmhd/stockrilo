import { createFileRoute } from "@tanstack/react-router";
import { useModifierSearch } from "@/components/modifiers/modifier-search";
import { ModifiersView } from "@/components/modifiers/modifiers";
import { useModifiers } from "@/modules/modifiers/hooks/use-modifiers";

function ModifiersPage() {
  const { sessionId } = Route.useRouteContext();
  const [initialSearch, rememberSearch] = useModifierSearch();
  const state = useModifiers(sessionId);
  return (
    <ModifiersView
      initialSearch={initialSearch}
      key={sessionId}
      onOpen={rememberSearch}
      {...state}
    />
  );
}
export const Route = createFileRoute("/app/modifiers/")({
  component: ModifiersPage,
});

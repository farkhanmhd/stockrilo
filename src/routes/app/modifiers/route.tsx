import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { ModifierSearchContext } from "@/components/modifiers/modifier-search";

function ModifiersLayout() {
  const state = useState<string>();
  return (
    <ModifierSearchContext value={state}>
      <Outlet />
    </ModifierSearchContext>
  );
}
export const Route = createFileRoute("/app/modifiers")({
  component: ModifiersLayout,
});

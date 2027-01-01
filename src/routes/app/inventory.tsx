import { createFileRoute } from "@tanstack/react-router";
import { InventoryView } from "@/components/inventory/inventory";
import { useInventory } from "@/modules/inventory/hooks/use-inventory";

function InventoryPage() {
  const { sessionId } = Route.useRouteContext();
  const state = useInventory(sessionId);
  return <InventoryView key={sessionId} {...state} />;
}

export const Route = createFileRoute("/app/inventory")({
  component: InventoryPage,
});

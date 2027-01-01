import { createFileRoute } from "@tanstack/react-router";
import { Inventory } from "@/components/inventory/inventory";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useInventory } from "@/modules/inventory/hooks/use-inventory";

function InventoryPage() {
  const { sessionId } = Route.useRouteContext();
  const state = useInventory(sessionId);
  return (
    <Inventory.Root data={state} key={sessionId}>
      <Inventory.Summary />
      <Inventory.ReadError />
      <Tabs className="min-w-0" defaultValue="levels">
        <Inventory.Navigation />
        <TabsContent className="min-w-0 space-y-4" value="levels">
          <Inventory.Filters />
          <Inventory.StockTable />
        </TabsContent>
        <TabsContent value="history">
          <Inventory.History />
        </TabsContent>
        <TabsContent value="slots">
          <Inventory.Slots />
        </TabsContent>
      </Tabs>
    </Inventory.Root>
  );
}

export const Route = createFileRoute("/app/inventory")({
  component: InventoryPage,
});

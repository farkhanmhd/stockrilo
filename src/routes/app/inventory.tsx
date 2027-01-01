import { createFileRoute } from "@tanstack/react-router";
import {
  AddInventory,
  InventoryDialogs,
} from "@/components/inventory/add-inventory";
import { AdjustStock } from "@/components/inventory/adjust-stock";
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
          <Inventory.Filters>
            <AddInventory.Root>
              <AddInventory.Trigger />
              <AddInventory.Frame>
                <AddInventory.Name />
                <AddInventory.Unit />
                <AddInventory.Quantities />
                <AddInventory.Slot />
                <AddInventory.Actions />
              </AddInventory.Frame>
            </AddInventory.Root>
          </Inventory.Filters>
          <InventoryDialogs />
          <AdjustStock.Root sessionId={sessionId}>
            <AdjustStock.Frame>
              <AdjustStock.Operation />
              <AdjustStock.Amount />
              <AdjustStock.Reason />
              <AdjustStock.Note />
              <AdjustStock.Preview />
              <AdjustStock.Actions />
            </AdjustStock.Frame>
          </AdjustStock.Root>
          <Inventory.StockList />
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

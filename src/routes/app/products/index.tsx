import { createFileRoute } from "@tanstack/react-router";
import { ProductsView } from "@/components/products/products";
import { useProducts } from "@/modules/products/hooks/use-products";

function ProductsPage() {
  const { sessionId } = Route.useRouteContext();
  const state = useProducts(sessionId, "catalog");
  return <ProductsView {...state} />;
}
export const Route = createFileRoute("/app/products/")({
  component: ProductsPage,
});

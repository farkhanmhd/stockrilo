import { createFileRoute } from "@tanstack/react-router";
import { ProductForm } from "@/components/products/product-form";
import { useProducts } from "@/modules/products/hooks/use-products";

function CreateProductPage() {
  const { sessionId } = Route.useRouteContext();
  const state = useProducts(sessionId, "create");
  return <ProductForm key={sessionId} sessionId={sessionId} {...state} />;
}
export const Route = createFileRoute("/app/products_/new")({
  component: CreateProductPage,
});

import { createFileRoute } from "@tanstack/react-router";
import { ProductForm } from "@/components/products/product-form";
import { useProducts } from "@/modules/products/hooks/use-products";

function EditProductPage() {
  const { sessionId } = Route.useRouteContext();
  const { productId } = Route.useParams();
  const state = useProducts(sessionId, "edit", productId);
  return (
    <ProductForm
      key={`${sessionId}:${productId}`}
      sessionId={sessionId}
      {...state}
    />
  );
}

export const Route = createFileRoute("/app/products/$productId")({
  component: EditProductPage,
});

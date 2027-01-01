import { createFileRoute } from "@tanstack/react-router";
import { CategoriesView } from "@/components/categories/categories";
import { useCategories } from "@/modules/categories/hooks/use-categories";

function CategoriesPage() {
  const { sessionId } = Route.useRouteContext();
  const state = useCategories(sessionId);
  return <CategoriesView key={sessionId} sessionId={sessionId} {...state} />;
}

export const Route = createFileRoute("/app/categories")({
  component: CategoriesPage,
});

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import { categoriesClient } from "@/modules/categories/categories.client";
import { settingsClient } from "@/modules/settings/settings.client";
import { productsClient } from "../products.client";

export function useProducts(sessionId: string, view: "catalog" | "create") {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const result = useLiveQuery(async () => {
    const key = { sessionId, attempt };
    try {
      const [categories, settings, products] = await Promise.all([
        categoriesClient.ListCategories(sessionId),
        settingsClient.GetSettings(),
        view === "catalog" ? productsClient.ListProducts(sessionId) : [],
      ]);
      if (!settings) {
        return { ...key, data: null };
      }
      const prices = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: settings.currency,
      });
      return {
        ...key,
        data: {
          categories,
          active: categories.filter((category) => category.active),
          products,
          currency: prices.resolvedOptions().currency ?? settings.currency,
        },
      };
    } catch {
      return { ...key, data: null };
    }
  }, [sessionId, attempt, view]);
  const data =
    result?.sessionId === sessionId && result.attempt === attempt
      ? result.data
      : undefined;
  return { data: data ?? undefined, failed: data === null, retry };
}
export type ProductsState = ReturnType<typeof useProducts>;

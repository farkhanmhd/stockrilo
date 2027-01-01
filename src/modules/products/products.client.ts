import type { StockriloDatabase } from "@/db/database";

export interface ProductsClientContract {
  CountByCategory: (ids: string[]) => Promise<ReadonlyMap<string, number>>;
}

export function createProductsClient(
  database: StockriloDatabase
): ProductsClientContract {
  return {
    async CountByCategory(ids) {
      const counts = new Map<string, number>();
      await database
        .table("products")
        .where("categoryId")
        .anyOf(ids)
        .eachKey((key) => {
          if (typeof key === "string") {
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        });
      return counts;
    },
  };
}

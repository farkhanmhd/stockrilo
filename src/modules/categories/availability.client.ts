import type { StockriloDatabase } from "@/db/database";
import type { CategoriesRepositoryContract } from "./internal/categories.repository";
import { CategoriesRepository } from "./internal/categories.repository";

// Used inside product writes without depending on product counts.
export interface CategoryAvailabilityClientContract {
  /** Returns false for a missing or hidden category. */
  IsActive: (categoryId: string) => Promise<boolean>;
}

export function createCategoryAvailabilityClient(
  database: StockriloDatabase
): CategoryAvailabilityClientContract {
  const repository: CategoriesRepositoryContract = new CategoriesRepository(
    database
  );
  return {
    async IsActive(categoryId) {
      return (await repository.Get(categoryId))?.active === true;
    },
  };
}

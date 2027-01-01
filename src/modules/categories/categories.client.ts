import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import { createSessionClient } from "@/modules/auth/session.client";
import { createProductsClient } from "@/modules/products/products.client";
import type {
  CategoryDirection,
  ProductCounts,
} from "./internal/categories.model";
import { CategoriesRepository } from "./internal/categories.repository";
import type { CategoriesServiceContract } from "./internal/categories.service";
import { CategoriesService } from "./internal/categories.service";

export type {
  Category,
  CategoryChangeResult,
  CategoryDirection,
} from "./internal/categories.model";
export { categoryNameSchema } from "./internal/categories.model";

export interface CategoriesClientContract {
  /** Adds an active category at the end of the display order. */
  CreateCategory: CategoriesServiceContract["CreateCategory"];
  /** Removes a category only if no products reference it. */
  DeleteCategory: CategoriesServiceContract["DeleteCategory"];
  /** Returns visible categories in display order. */
  ListActiveCategories: CategoriesServiceContract["ListActiveCategories"];
  /** Returns all categories with product counts in display order. */
  ListCategories: CategoriesServiceContract["ListCategories"];
  /** Moves a category one place unless it is already at the requested boundary. */
  MoveCategory: CategoriesServiceContract["MoveCategory"];
  /** Changes visibility while preserving the category’s position. */
  SetCategoryActive: CategoriesServiceContract["SetCategoryActive"];
}

export class CategoriesClient implements CategoriesClientContract {
  private readonly service: CategoriesServiceContract;
  constructor(
    database: StockriloDatabase,
    counts: ProductCounts = createProductsClient(database).CountByCategory
  ) {
    this.service = new CategoriesService(
      new CategoriesRepository(database),
      createSessionClient(database),
      database,
      counts
    );
  }
  ListCategories(sessionId: string) {
    return this.service.ListCategories(sessionId);
  }
  ListActiveCategories(sessionId: string) {
    return this.service.ListActiveCategories(sessionId);
  }
  CreateCategory(sessionId: string, name: string) {
    return this.service.CreateCategory(sessionId, name);
  }
  MoveCategory(sessionId: string, id: string, direction: CategoryDirection) {
    return this.service.MoveCategory(sessionId, id, direction);
  }
  SetCategoryActive(sessionId: string, id: string, active: boolean) {
    return this.service.SetCategoryActive(sessionId, id, active);
  }
  DeleteCategory(sessionId: string, id: string) {
    return this.service.DeleteCategory(sessionId, id);
  }
}

export const categoriesClient: CategoriesClientContract = new CategoriesClient(
  db
);

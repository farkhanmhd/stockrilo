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
  CreateCategory: CategoriesServiceContract["CreateCategory"];
  DeleteCategory: CategoriesServiceContract["DeleteCategory"];
  ListActiveCategories: CategoriesServiceContract["ListActiveCategories"];
  ListCategories: CategoriesServiceContract["ListCategories"];
  MoveCategory: CategoriesServiceContract["MoveCategory"];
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

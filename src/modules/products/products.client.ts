import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import { createSessionClient } from "@/modules/auth/session.client";
import { createCategoryAvailabilityClient } from "@/modules/categories/availability.client";
import { createSettingsClient } from "@/modules/settings/settings.client";
import { ProductsRepository } from "./internal/products.repository";
import type { ProductsServiceContract } from "./internal/products.service";
import { ProductsService } from "./internal/products.service";

export type {
  Product,
  ProductChangeResult,
  ProductInput,
} from "./internal/products.model";
export {
  currencyPrecision,
  productNameSchema,
  productPriceSchema,
} from "./internal/products.model";

export interface ProductsClientContract {
  CountByCategory: (ids: string[]) => Promise<ReadonlyMap<string, number>>;
  CreateProduct: ProductsServiceContract["CreateProduct"];
  ListProducts: ProductsServiceContract["ListProducts"];
}

export function createProductsClient(
  database: StockriloDatabase
): ProductsClientContract {
  const repository = new ProductsRepository(database);
  const service = new ProductsService({
    categories: createCategoryAvailabilityClient(database),
    sessions: createSessionClient(database),
    settings: createSettingsClient(database),
    transactions: database,
    repository,
  });
  return {
    CountByCategory: (ids) => repository.CountByCategory(ids),
    CreateProduct: (sessionId, input) =>
      service.CreateProduct(sessionId, input),
    ListProducts: (sessionId) => service.ListProducts(sessionId),
  };
}

export const productsClient = createProductsClient(db);

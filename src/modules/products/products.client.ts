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
  ProductReadResult,
} from "./internal/products.model";
export {
  currencyPrecision,
  productImageSchema,
  productImageTypes,
  productNameSchema,
  productPriceSchema,
} from "./internal/products.model";

/** Public catalog operations for the Products UI and other modules. */
export interface ProductsClientContract {
  /** Returns product counts for category protection. A missing entry means zero products. */
  CountByCategory: (ids: string[]) => Promise<ReadonlyMap<string, number>>;
  /** Creates a product in an active category. Returns a status for invalid input, an unavailable category, an expired session or a storage failure. */
  CreateProduct: ProductsServiceContract["CreateProduct"];
  /** Returns a product by ID or a status for a missing product, expired session or storage failure. */
  GetProductById: ProductsServiceContract["GetProductById"];
  /** Lists all products for a valid session newest first. Rejects on session or storage errors. */
  ListProducts: ProductsServiceContract["ListProducts"];
  /** Updates an existing product in an active category. Omit optional fields to keep them or pass an empty SKU or undefined image to clear them. Returns a status on failure. */
  UpdateProduct: ProductsServiceContract["UpdateProduct"];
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
    GetProductById: (sessionId, productId) =>
      service.GetProductById(sessionId, productId),
    ListProducts: (sessionId) => service.ListProducts(sessionId),
    UpdateProduct: (sessionId, productId, input) =>
      service.UpdateProduct(sessionId, productId, input),
  };
}

export const productsClient = createProductsClient(db);

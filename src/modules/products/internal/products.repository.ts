import type { StockriloDatabase } from "@/db/database";
import type { Product } from "./products.model";

/** Persists product records and reads category usage within the caller’s transaction. */
export interface ProductsRepositoryContract {
  /** Counts products for the requested category IDs. The map omits IDs with no products. */
  CountByCategory: (ids: string[]) => Promise<ReadonlyMap<string, number>>;
  /** Returns the product with this ID or undefined if it no longer exists. */
  GetProductById: (id: string) => Promise<Product | undefined>;
  /** Adds a product and rejects an existing ID without overwriting the record. */
  Insert: (product: Product) => Promise<void>;
  /** Lists all products in descending order of creation time. */
  List: () => Promise<Product[]>;
  /** Updates editable fields and the modification time. Returns false for a missing ID. */
  UpdateProduct: (
    id: string,
    changes: Omit<Product, "id" | "createdAt">
  ) => Promise<boolean>;
}

export class ProductsRepository implements ProductsRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  private get products() {
    return this.database.table<Product, string>("products");
  }
  GetProductById(id: string) {
    return this.products.get(id);
  }
  async UpdateProduct(id: string, changes: Omit<Product, "id" | "createdAt">) {
    return (await this.products.update(id, changes)) === 1;
  }
  async Insert(product: Product) {
    await this.products.add(product);
  }
  List() {
    return this.products.reverse().sortBy("createdAt");
  }
  async CountByCategory(ids: string[]) {
    const counts = new Map<string, number>();
    await this.products
      .where("categoryId")
      .anyOf(ids)
      .eachKey((key) => {
        if (typeof key === "string") {
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      });
    return counts;
  }
}

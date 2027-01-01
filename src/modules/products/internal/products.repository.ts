import type { StockriloDatabase } from "@/db/database";
import type { Product } from "./products.model";

export interface ProductsRepositoryContract {
  CountByCategory: (ids: string[]) => Promise<ReadonlyMap<string, number>>;
  Insert: (product: Product) => Promise<void>;
  List: () => Promise<Product[]>;
}

export class ProductsRepository implements ProductsRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }
  private get products() {
    return this.database.table<Product, string>("products");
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

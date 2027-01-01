import type { TransactionRunner } from "@/db/database";
import type { SessionClientContract } from "@/modules/auth/session.client";
import type { CategoryAvailabilityClientContract } from "@/modules/categories/availability.client";
import type { SettingsClientContract } from "@/modules/settings/settings.client";
import type {
  Product,
  ProductChangeResult,
  ProductInput,
} from "./products.model";
import { productSchema } from "./products.model";
import type { ProductsRepositoryContract } from "./products.repository";

/** Coordinates product reads and writes with session and business rule checks. */
export interface ProductsServiceContract {
  /** Checks the session, input, currency precision and active category in the same transaction as the insert. Returns a status on failure. */
  CreateProduct: (
    sessionId: string,
    input: ProductInput
  ) => Promise<ProductChangeResult>;
  /** Returns products newest first. Rejects if the session is invalid or the read fails. */
  ListProducts: (sessionId: string) => Promise<Product[]>;
}

interface ProductsDependencies {
  categories: CategoryAvailabilityClientContract;
  repository: ProductsRepositoryContract;
  sessions: SessionClientContract;
  settings: SettingsClientContract;
  transactions: TransactionRunner;
}

export class ProductsService implements ProductsServiceContract {
  private readonly dependencies: ProductsDependencies;
  constructor(dependencies: ProductsDependencies) {
    this.dependencies = dependencies;
  }
  ListProducts(sessionId: string) {
    const { transactions, sessions, repository } = this.dependencies;
    return transactions.transaction("r", ["sessions", "products"], async () => {
      if (!(await sessions.GetActor(sessionId))) {
        throw new Error("Signed out");
      }
      return repository.List();
    });
  }
  async CreateProduct(
    sessionId: string,
    input: ProductInput
  ): Promise<ProductChangeResult> {
    const { transactions, sessions, settings, categories, repository } =
      this.dependencies;
    try {
      return await transactions.transaction(
        "rw",
        ["sessions", "settings", "categories", "products"],
        async (): Promise<ProductChangeResult> => {
          if (!(await sessions.GetActor(sessionId))) {
            return { status: "signedOut" };
          }
          const business = await settings.GetSettings();
          if (!business) {
            return { status: "storageError" };
          }
          const parsed = productSchema(business.currency).safeParse(input);
          if (!parsed.success) {
            return { status: "invalid" };
          }
          if (!(await categories.IsActive(parsed.data.categoryId))) {
            return { status: "categoryUnavailable" };
          }
          const now = new Date().toISOString();
          await repository.Insert({
            ...parsed.data,
            id: crypto.randomUUID(),
            createdAt: now,
            updatedAt: now,
          });
          return { status: "success" };
        }
      );
    } catch {
      return { status: "storageError" };
    }
  }
}

import type { TransactionRunner } from "@/db/database";
import type { SessionClientContract } from "@/modules/auth/session.client";
import type {
  Category,
  CategoryChangeResult,
  CategoryDirection,
  ProductCounts,
} from "./categories.model";
import { categoryNameSchema } from "./categories.model";
import type { CategoriesRepositoryContract } from "./categories.repository";

export interface CategoriesServiceContract {
  /** Appends an active category. Blank and case-insensitive duplicate names return distinct failures. */
  CreateCategory: (
    sessionId: string,
    name: string
  ) => Promise<CategoryChangeResult>;
  /** Permanently removes an unused category, checking usage inside the write transaction. */
  DeleteCategory: (
    sessionId: string,
    id: string
  ) => Promise<CategoryChangeResult>;
  /** Returns visible categories in display order. Rejects invalid sessions and storage errors. */
  ListActiveCategories: (sessionId: string) => Promise<Category[]>;
  /** Lists all categories with counts in display order. Rejects invalid sessions and storage errors. */
  ListCategories: (sessionId: string) => Promise<Category[]>;
  /** Swaps adjacent categories in the latest order. At a boundary the operation succeeds without writing. */
  MoveCategory: (
    sessionId: string,
    id: string,
    direction: CategoryDirection
  ) => Promise<CategoryChangeResult>;
  /** Sets visibility without changing order. Returns missing for a deleted category. */
  SetCategoryActive: (
    sessionId: string,
    id: string,
    active: boolean
  ) => Promise<CategoryChangeResult>;
}

export class CategoriesService implements CategoriesServiceContract {
  private readonly repository: CategoriesRepositoryContract;
  private readonly sessions: SessionClientContract;
  private readonly transactions: TransactionRunner;
  private readonly counts: ProductCounts;
  constructor(
    repository: CategoriesRepositoryContract,
    sessions: SessionClientContract,
    transactions: TransactionRunner,
    counts: ProductCounts
  ) {
    this.repository = repository;
    this.sessions = sessions;
    this.transactions = transactions;
    this.counts = counts;
  }

  ListCategories(sessionId: string) {
    return this.transactions.transaction(
      "r",
      ["sessions", "categories", "products"],
      async () => {
        if (!(await this.sessions.GetActor(sessionId))) {
          throw new Error("Signed out");
        }
        const records = await this.repository.List();
        const counts = await this.counts(records.map((record) => record.id));
        return records.map(({ id, name, position, active }) => ({
          id,
          name,
          position,
          active,
          productCount: counts.get(id) ?? 0,
        }));
      }
    );
  }

  async ListActiveCategories(sessionId: string) {
    const categories = await this.ListCategories(sessionId);
    return categories.filter((category) => category.active);
  }

  private async Write(
    sessionId: string,
    action: () => Promise<CategoryChangeResult>
  ): Promise<CategoryChangeResult> {
    try {
      return await this.transactions.transaction(
        "rw",
        ["sessions", "categories", "products"],
        async (): Promise<CategoryChangeResult> => {
          if (!(await this.sessions.GetActor(sessionId))) {
            return { status: "signedOut" };
          }
          return action();
        }
      );
    } catch {
      return { status: "storageError" };
    }
  }

  CreateCategory(sessionId: string, name: string) {
    return this.Write(sessionId, async () => {
      const parsed = categoryNameSchema.safeParse(name);
      if (!parsed.success) {
        return { status: "invalid" };
      }
      // Normalize composed accents and case variants such as ß, ẞ and SS.
      const normalizedName = parsed.data
        .normalize("NFC")
        .toLowerCase()
        .toUpperCase();
      if (await this.repository.HasName(normalizedName)) {
        return { status: "duplicate" };
      }
      const now = new Date().toISOString();
      await this.repository.Insert({
        id: crypto.randomUUID(),
        active: true,
        name: parsed.data,
        normalizedName,
        position: await this.repository.Count(),
        createdAt: now,
        updatedAt: now,
      });
      return { status: "success" };
    });
  }

  MoveCategory(sessionId: string, id: string, direction: CategoryDirection) {
    return this.Write(sessionId, async () => {
      const record = await this.repository.Get(id);
      if (!record) {
        return { status: "missing" };
      }
      const delta = direction === "up" ? -1 : 1;
      await this.repository.Swap(record, record.position + delta);
      return { status: "success" };
    });
  }

  SetCategoryActive(sessionId: string, id: string, active: boolean) {
    return this.Write(sessionId, async () => {
      const record = await this.repository.Get(id);
      if (!record) {
        return { status: "missing" };
      }
      if (record.active === active) {
        return { status: "success" };
      }
      if (!active && (await this.HasProducts(id))) {
        return { status: "inUse" };
      }
      await this.repository.SetActive(id, active);
      return { status: "success" };
    });
  }

  private async HasProducts(id: string) {
    const counts = await this.counts([id]);
    return (counts.get(id) ?? 0) !== 0;
  }

  DeleteCategory(sessionId: string, id: string) {
    return this.Write(sessionId, async () => {
      const record = await this.repository.Get(id);
      if (!record) {
        return { status: "missing" };
      }
      if (await this.HasProducts(id)) {
        return { status: "inUse" };
      }
      await this.repository.Delete(record);
      return { status: "success" };
    });
  }
}

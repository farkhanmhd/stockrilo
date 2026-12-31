import type { TransactionRunner } from "@/db/database";
import type {
  BusinessSettings,
  UpdateBusinessSettings,
} from "./settings.model";
import {
  DEFAULT_BUSINESS_SETTINGS,
  updateBusinessSettingsSchema,
} from "./settings.model";
import type { SettingsRepositoryContract } from "./settings.repository";

export interface SettingsServiceContract {
  /** Returns stored settings or the defaults without writing a missing record. */
  GetSettings: () => Promise<BusinessSettings>;
  /** Validates and merges the patch atomically, retaining the current business name when the input is blank. */
  UpdateSettings: (input: UpdateBusinessSettings) => Promise<BusinessSettings>;
}

export class SettingsService implements SettingsServiceContract {
  private readonly transactions: TransactionRunner;
  private readonly repository: SettingsRepositoryContract;

  constructor(
    repository: SettingsRepositoryContract,
    transactions: TransactionRunner
  ) {
    this.transactions = transactions;
    this.repository = repository;
  }

  async GetSettings(): Promise<BusinessSettings> {
    const existing = await this.repository.Get();
    if (existing) {
      return existing;
    }

    return DEFAULT_BUSINESS_SETTINGS;
  }

  UpdateSettings(input: UpdateBusinessSettings): Promise<BusinessSettings> {
    // Dexie joins the Owner registration transaction when setup calls this service.
    return this.transactions.transaction("rw", "settings", async () => {
      const current = await this.GetSettings();

      const sanitizedInput: UpdateBusinessSettings = { ...input };

      if (
        sanitizedInput.businessName !== undefined &&
        sanitizedInput.businessName.trim() === ""
      ) {
        sanitizedInput.businessName = current.businessName;
      }

      const parsed = updateBusinessSettingsSchema.parse(sanitizedInput);
      const next: BusinessSettings = {
        ...current,
        ...parsed,
        updatedAt: new Date().toISOString(),
      };

      return this.repository.Save(next);
    });
  }
}

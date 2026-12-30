import type {
  BusinessSettings,
  UpdateBusinessSettings,
} from "./settings.model";
import {
  DEFAULT_BUSINESS_SETTINGS,
  updateBusinessSettingsSchema,
} from "./settings.model";
import type { SettingsRepositoryContract } from "./settings.repository";
import { settingsRepository } from "./settings.repository";

export interface SettingsServiceContract {
  GetSettings: () => Promise<BusinessSettings>;
  UpdateSettings: (input: UpdateBusinessSettings) => Promise<BusinessSettings>;
}

export class SettingsService implements SettingsServiceContract {
  private readonly repository: SettingsRepositoryContract;

  constructor(repository: SettingsRepositoryContract) {
    this.repository = repository;
  }

  async GetSettings(): Promise<BusinessSettings> {
    const existing = await this.repository.Get();
    if (existing) {
      return existing;
    }

    return DEFAULT_BUSINESS_SETTINGS;
  }

  async UpdateSettings(
    input: UpdateBusinessSettings
  ): Promise<BusinessSettings> {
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

    return await this.repository.Save(next);
  }
}

export const settingsService = new SettingsService(settingsRepository);

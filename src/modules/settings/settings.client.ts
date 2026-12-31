import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import type {
  BusinessSettings,
  UpdateBusinessSettings,
} from "./internal/settings.model";
import { SettingsRepository } from "./internal/settings.repository";
import type { SettingsServiceContract } from "./internal/settings.service";
import { SettingsService } from "./internal/settings.service";

export type {
  BusinessSettings,
  BusinessType,
  ThemeMode,
  UpdateBusinessSettings,
} from "./internal/settings.model";
export { BUSINESS_TYPES } from "./internal/settings.model";

export interface SettingsClientContract {
  /** Returns saved settings, defaults for a missing record, or undefined if the read fails. */
  GetSettings: () => Promise<BusinessSettings | undefined>;
  /** Applies a partial update and returns the saved settings, or undefined on validation or storage failure. */
  UpdateSettings: (
    input: UpdateBusinessSettings
  ) => Promise<BusinessSettings | undefined>;
}

export class SettingsClient implements SettingsClientContract {
  private readonly service: SettingsServiceContract;

  constructor(service: SettingsServiceContract) {
    this.service = service;
  }

  async GetSettings(): Promise<BusinessSettings | undefined> {
    try {
      return await this.service.GetSettings();
    } catch {
      return undefined;
    }
  }

  async UpdateSettings(
    input: UpdateBusinessSettings
  ): Promise<BusinessSettings | undefined> {
    try {
      return await this.service.UpdateSettings(input);
    } catch {
      return undefined;
    }
  }
}

export { updateBusinessSettingsSchema } from "./internal/settings.model";
export function createSettingsClient(
  database: StockriloDatabase
): SettingsClientContract {
  return new SettingsClient(
    new SettingsService(new SettingsRepository(database), database)
  );
}

export const settingsClient = createSettingsClient(db);

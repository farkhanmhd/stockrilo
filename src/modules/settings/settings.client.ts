import type {
  BusinessSettings,
  UpdateBusinessSettings,
} from "./internal/settings.model";
import type { SettingsServiceContract } from "./internal/settings.service";
import { settingsService } from "./internal/settings.service";

export type {
  BusinessSettings,
  BusinessType,
  ThemeMode,
  UpdateBusinessSettings,
} from "./internal/settings.model";
export { BUSINESS_TYPES } from "./internal/settings.model";

export interface SettingsClientContract {
  GetSettings: () => Promise<BusinessSettings | undefined>;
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

export const settingsClient = new SettingsClient(settingsService);

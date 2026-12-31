import type { StockriloDatabase } from "@/db/database";

import type { BusinessSettings } from "./settings.model";
import { SETTINGS_RECORD_ID } from "./settings.model";

export interface SettingsRepositoryContract {
  /** Reads the settings record and returns undefined if it does not exist. */
  Get: () => Promise<BusinessSettings | undefined>;
  /** Inserts or replaces the complete settings record and returns it. */
  Save: (settings: BusinessSettings) => Promise<BusinessSettings>;
}

export class SettingsRepository implements SettingsRepositoryContract {
  private readonly database: StockriloDatabase;

  constructor(database: StockriloDatabase) {
    this.database = database;
  }

  async Get(): Promise<BusinessSettings | undefined> {
    return await this.database.settings.get(SETTINGS_RECORD_ID);
  }

  async Save(settings: BusinessSettings): Promise<BusinessSettings> {
    await this.database.settings.put(settings);
    return settings;
  }
}

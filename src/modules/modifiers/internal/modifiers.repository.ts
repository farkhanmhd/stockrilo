import type { StockriloDatabase } from "@/db/database";
import type {
  CreateModifierGroupInput,
  ModifierGroup,
} from "./modifiers.model";

interface ModifierGroupRecord extends ModifierGroup {
  normalizedName: string;
}

export interface ModifiersRepositoryContract {
  /** Inserts a validated group unless its normalized name is already taken. */
  Insert: (input: CreateModifierGroupInput) => Promise<"success" | "duplicate">;
  /** Returns groups in creation order without their normalized names. */
  List: () => Promise<ModifierGroup[]>;
}

export class ModifiersRepository implements ModifiersRepositoryContract {
  private readonly database: StockriloDatabase;
  constructor(database: StockriloDatabase) {
    this.database = database;
  }

  private get groups() {
    return this.database.table<ModifierGroupRecord, string>("modifierGroups");
  }

  async List() {
    const records = await this.groups.orderBy("createdAt").toArray();
    return records.map(
      ({ id, name, selection, required, createdAt, updatedAt }) => ({
        id,
        name,
        selection,
        required,
        createdAt,
        updatedAt,
      })
    );
  }

  async Insert(
    input: CreateModifierGroupInput
  ): Promise<"success" | "duplicate"> {
    const normalizedName = input.name
      .normalize("NFC")
      .toLowerCase()
      .toUpperCase();
    if (await this.groups.get({ normalizedName })) {
      return "duplicate";
    }
    // Keep creation order even if two writes share the same millisecond.
    const latest = await this.groups.orderBy("createdAt").last();
    const now = Date.now();
    const timestamp = new Date(
      latest ? Math.max(now, Date.parse(latest.createdAt) + 1) : now
    ).toISOString();
    await this.groups.add({
      ...input,
      id: crypto.randomUUID(),
      normalizedName,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    return "success";
  }
}

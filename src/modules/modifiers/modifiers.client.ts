import type { StockriloDatabase } from "@/db/database";
import { db } from "@/db/database";
import { createSessionClient } from "@/modules/auth/session.client";
import type { CreateModifierGroupInput } from "./internal/modifiers.model";
import { ModifiersRepository } from "./internal/modifiers.repository";
import type { ModifiersServiceContract } from "./internal/modifiers.service";
import { ModifiersService } from "./internal/modifiers.service";

export type {
  CreateModifierGroupInput,
  CreateModifierGroupResult,
  ModifierGroup,
} from "./internal/modifiers.model";
export { modifierGroupNameSchema } from "./internal/modifiers.model";

export interface ModifiersClientContract {
  /** Creates a group and returns a status the caller can use for feedback. */
  CreateModifierGroup: ModifiersServiceContract["CreateModifierGroup"];
  /** Returns groups from oldest to newest. Rejects on session or storage failure. */
  ListModifierGroups: ModifiersServiceContract["ListModifierGroups"];
}

export class ModifiersClient implements ModifiersClientContract {
  private readonly service: ModifiersServiceContract;
  constructor(database: StockriloDatabase) {
    this.service = new ModifiersService(
      new ModifiersRepository(database),
      createSessionClient(database),
      database
    );
  }

  ListModifierGroups(sessionId: string) {
    return this.service.ListModifierGroups(sessionId);
  }

  CreateModifierGroup(sessionId: string, input: CreateModifierGroupInput) {
    return this.service.CreateModifierGroup(sessionId, input);
  }
}

export const modifiersClient: ModifiersClientContract = new ModifiersClient(db);

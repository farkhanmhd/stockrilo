import type { TransactionRunner } from "@/db/database";
import type { SessionClientContract } from "@/modules/auth/session.client";
import type {
  CreateModifierGroupInput,
  CreateModifierGroupResult,
  ModifierGroup,
} from "./modifiers.model";
import { createModifierGroupSchema } from "./modifiers.model";
import type { ModifiersRepositoryContract } from "./modifiers.repository";

export interface ModifiersServiceContract {
  /** Validates and trims the input before attempting a write. */
  CreateModifierGroup: (
    sessionId: string,
    input: CreateModifierGroupInput
  ) => Promise<CreateModifierGroupResult>;
  /** Reads groups in creation order and rejects if the session is no longer active. */
  ListModifierGroups: (sessionId: string) => Promise<ModifierGroup[]>;
}

export class ModifiersService implements ModifiersServiceContract {
  private readonly repository: ModifiersRepositoryContract;
  private readonly sessions: SessionClientContract;
  private readonly transactions: TransactionRunner;
  constructor(
    repository: ModifiersRepositoryContract,
    sessions: SessionClientContract,
    transactions: TransactionRunner
  ) {
    this.repository = repository;
    this.sessions = sessions;
    this.transactions = transactions;
  }

  ListModifierGroups(sessionId: string) {
    return this.transactions.transaction(
      "r",
      ["sessions", "modifierGroups"],
      async () => {
        if (!(await this.sessions.GetActor(sessionId))) {
          throw new Error("Signed out");
        }
        return this.repository.List();
      }
    );
  }

  async CreateModifierGroup(
    sessionId: string,
    input: CreateModifierGroupInput
  ): Promise<CreateModifierGroupResult> {
    try {
      return await this.transactions.transaction(
        "rw",
        ["sessions", "modifierGroups"],
        async (): Promise<CreateModifierGroupResult> => {
          if (!(await this.sessions.GetActor(sessionId))) {
            return { status: "signedOut" };
          }
          const parsed = createModifierGroupSchema.safeParse(input);
          if (!parsed.success) {
            return { status: "invalid" };
          }
          return { status: await this.repository.Insert(parsed.data) };
        }
      );
    } catch {
      return { status: "storageError" };
    }
  }
}

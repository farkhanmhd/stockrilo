# Inventory Module — Foundation for Products and Modifiers

**Ready for review — [Step 5 — Adjust stock](#step-5--adjust-stock).** Steps 1–4 are merged into local `main`. Step 5 is on `feat/inventory-adjust-stock`.

## 1. Confirmed scope

Build Inventory as the single source of truth for stock balances, unit conversion, stock movements, and reusable Bill of Materials (BOM) slots.

The first milestone delivers a complete Inventory workspace and reusable domain APIs. Products, Modifiers, and checkout integrations follow in separate milestones.

### Confirmed decisions

| Decision             | Agreed behavior                                    |
| -------------------- | -------------------------------------------------- |
| First milestone      | Inventory workspace and reusable domain APIs       |
| Insufficient stock   | Reject deductions exceeding the available balance  |
| Supported units      | Nine predefined units from the prototype           |
| Packaging conversion | Count-based units use a 1:1 conversion             |
| Product integration  | Separate subsequent milestone                      |
| Modifier integration | Separate subsequent milestone                      |
| Checkout deduction   | Implement after Products and Modifiers integration |

### References

- [PRD §14 — Inventory Management](./stockrilo_prd.md#14-inventory-management)
- [PRD §20.2 — Connected Inventory Data Models](./stockrilo_prd.md#202-connected-inventory-bom--modifier-data-models)
- [PRD §25.4 — Acceptance Criteria](./stockrilo_prd.md#254-connected-inventory-bom--modifier-consumption)
- [Inventory prototype](./reference.html#L10276)

## 2. Architecture

```mermaid
flowchart TD
    I[Inventory Module]
    I --> A[Inventory Items]
    I --> B[BOM Slots]
    I --> C[Stock Movements]
    I --> D[Unit Conversion]

    P[Products] -->|Direct stock and recipes| I
    M[Modifiers] -->|Inventory effects| I
    P -->|Assignments and overrides| M

    POS[Checkout] --> P
    POS --> M
    POS -->|Atomic deductions| I

    R[Reports and Dashboard] --> I
```

### Domain ownership

| Responsibility                          | Module    |
| --------------------------------------- | --------- |
| Stock balances and minimum thresholds   | Inventory |
| Unit conversion and quantity validation | Inventory |
| BOM slot definitions                    | Inventory |
| Stock movement history                  | Inventory |
| Inventory tracking mode and recipes     | Products  |
| Modifier inventory effects              | Modifiers |
| Product-specific modifier overrides     | Products  |
| Payment and transaction orchestration   | POS       |

Products and Modifiers consume Inventory through its public client. All stock changes remain under Inventory's control.

### Module structure

```text
src/modules/inventory/
├── inventory.client.ts
├── hooks/
│   ├── use-inventory.ts
│   ├── use-stock-movements.ts
│   └── use-bom-slots.ts
└── internal/
    ├── inventory.model.ts
    ├── inventory.repository.ts
    ├── inventory.service.ts
    └── inventory-units.ts
```

Keep UI components under `src/components/inventory/` and register a dedicated `/app/inventory` route.

Follow existing repository, service, client, and module hook patterns. Use named contracts, PascalCase domain methods, Zod validation, and service-owned Dexie transactions.

### Database schema v7

Schema v7 adds three stores while preserving existing business data.

| Store            | Main fields                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `inventoryItems` | ID, name, kind, category, base unit, display unit, quantity on hand, minimum stock, default slot ID, timestamps, deletion timestamp                                |
| `bomSlots`       | ID, name, unique normalized name, timestamps                                                                                                                       |
| `stockMovements` | ID, inventory item ID, item name snapshot, movement type, signed quantity change, resulting balance, base unit, actor ID, note, optional transaction ID, timestamp |

Use stable IDs for relationships. Renaming a BOM slot updates its displayed name across consumers without rewriting every related record.

### Public client

The [Inventory client](./src/modules/inventory/inventory.client.ts) exposes all 12 operations through `InventoryClientContract`. Add hooks as the workspace needs them. Hooks must use this client and handle its typed result statuses.

| Method                   | Responsibility                          |
| ------------------------ | --------------------------------------- |
| `ListInventoryItems`     | Retrieve active inventory items         |
| `GetInventoryItemById`   | Retrieve a single item                  |
| `GetInventoryItemsByIds` | Batch-resolve inventory references      |
| `CreateInventoryItem`    | Create an item and its initial movement |
| `UpdateInventoryItem`    | Update metadata independently of stock  |
| `DeleteInventoryItem`    | Remove an item while preserving history |
| `AdjustStock`            | Add, deduct, or set an exact balance    |
| `ListStockMovements`     | Retrieve filtered movement history      |
| `ListBomSlots`           | Retrieve reusable slots                 |
| `CreateBomSlot`          | Create a unique slot                    |
| `UpdateBomSlot`          | Rename an existing slot                 |
| `DeleteBomSlot`          | Delete an unused slot                   |

Export shared inventory types, conversion utilities, compatible-unit helpers, and stock-status calculations through the public entry point.

## 3. Business rules

### Unit normalization

Store quantities and minimum thresholds in canonical base units.

| Measurement | Display units                             | Base unit | Conversion     |
| ----------- | ----------------------------------------- | --------- | -------------- |
| Weight      | `kg`, `g`                                 | `g`       | 1 kg = 1,000 g |
| Volume      | `L`, `ml`                                 | `ml`      | 1 L = 1,000 ml |
| Count       | `pcs`, `portion`, `pack`, `box`, `bottle` | `pcs`     | 1:1            |

- Accept comma and period decimal separators.
- Support up to three decimal places in canonical weight and volume quantities.
- Require whole numbers for count-based items.
- Restrict display-unit changes to compatible measurement families.
- Preserve canonical balances and thresholds when changing display units.
- Reject negative quantities, malformed inputs, and incompatible unit conversions.
- Defer custom units and configurable packaging ratios.

### Example

| Operation           | Stored balance | Display  |
| ------------------- | -------------: | -------- |
| Add 2 L of oat milk |       2,000 ml | 2 L      |
| Deduct 150 ml       |       1,850 ml | 1.85 L   |
| Add 10 boxes        |         10 pcs | 10 boxes |
| Deduct 3 boxes      |          7 pcs | 7 boxes  |

### Stock status

| Condition                                   | Status       |
| ------------------------------------------- | ------------ |
| Quantity equals zero                        | Out of stock |
| Quantity above zero and at or below minimum | Low stock    |
| Quantity above minimum                      | In stock     |

Calculate status dynamically from the balance and minimum threshold.

### Insufficient stock

When available stock is 500 ml and the user attempts to deduct 600 ml, the application must do the following.

- Display a localized validation message showing the available 500 ml.
- Keep the adjustment dialog open for correction.
- Preserve the existing balance.
- Create no stock movement.
- Allow a deduction of exactly 500 ml, resulting in zero stock.

Validate the latest persisted balance inside the transaction, including when another browser tab has adjusted the same item.

### Stock movement integrity

Every quantity change updates the balance and appends an immutable movement within one Dexie transaction.

| Operation                           | Movement type     |
| ----------------------------------- | ----------------- |
| Create inventory                    | Initial stock     |
| Add stock                           | Stock addition    |
| Deduct or set exact                 | Adjustment        |
| Damaged stock deduction             | Damaged stock     |
| Expired stock deduction             | Expired stock     |
| Future direct product sale          | Sale              |
| Future recipe or modifier deduction | Stock consumption |
| Future refund                       | Refund            |

Prevent duplicate submissions, reject adjustments that produce no change, and roll back the entire operation on failure.

Metadata edits must preserve the latest stock balance and must never generate stock movements.

### Referential integrity

- Soft-delete inventory items while retaining movement history.
- Preserve historical item names in movement snapshots.
- Reject duplicate normalized BOM slot names.
- Prevent deletion of referenced BOM slots.
- Resolve slot names through stable IDs.
- Introduce recipe and modifier cleanup through their respective public clients when those integrations are implemented.

## 4. Inventory workspace

Follow the prototype's three-tab layout using existing Stockrilo components, semantic theme tokens, and responsive conventions.

### Summary cards

- Total inventory items
- Low stock
- Out of stock
- Total movements

### Tab 1 — Stock levels

- Search by item name and category.
- Filter by All, In stock, Low stock, and Out of stock.
- Use a compact list like Products. Show the item name, status badge, optional BOM slot, and current balance in the selected display unit.
- Use the minimum threshold to determine status. Omit the minimum, base-unit conversion, and category from the list.
- Add inventory is available above the list. Each row has Edit and Delete icons. Step 5 adds Adjust.
- Display raw ingredients and stock materials only.

### Tab 2 — Movement history

- Display movements newest first.
- Filter by movement type and inventory item.
- Show timestamp, item, movement type, signed change, resulting balance, actor, and note.
- Preserve historical records independently of subsequent changes to inventory items.
- Provide no editing or deletion controls.

### Tab 3 — BOM slots

- Create, rename, and delete reusable slot tags.
- Normalize names to lowercase with underscores.
- Reject empty and duplicate names.
- Display usage counts.
- Explain why an in-use slot cannot be deleted.

Example slots include `milk_base`, `sweetener`, and `coffee_base`.

### Dialogs

| Dialog           | Fields and actions                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| Add inventory    | Item name, unit, initial stock, minimum stock, optional default BOM slot                                          |
| Edit inventory   | Item name, compatible display unit, minimum stock, default BOM slot, delete confirmation                          |
| Adjust stock     | Add, deduct, set exact, quantity, compatible unit, optional deduction reason, optional note, live balance preview |
| Delete inventory | Item identification, consequence explanation, explicit confirmation                                               |

Use TanStack Form for all forms, including inline BOM slot editors. Preserve submitted values on validation and storage failures.

Support English and Indonesian translations, keyboard navigation, responsive layouts, empty states, and recoverable loading errors. Use skeletons only for dynamic values.

## 5. Implementation roadmap

Follow the [default development workflow](./AGENTS.md#default-development-workflow) for each feature.

1. Create a fresh feature branch from local `main` after the preceding step merges.
2. Implement the step and run the applicable non-test checks in Section 6. Add, update, or run tests only when explicitly requested.
3. Use `$code-reviewer` to review the entire feature diff against `main`. Fix valid findings, rerun affected checks and requested tests, and repeat the full review until clean.
4. Update progress here and report the branch, changes, test and validation results, review outcome, blockers, and anything unverified. Mark a clean feature as ready for review by the user. Mark it merged only after verifying it is in local `main`.
5. Stop with the feature changes unstaged on the feature branch. Preserve unrelated work and existing staged changes.

The user handles commits, pushes, and merges. Perform any of these operations only when the user explicitly requests that operation. GitHub issues and pull requests also require an explicit request.

### Milestone 1 — Inventory foundation and workspace

| Step | Feature                                            | Status  | Branch                            |
| ---- | -------------------------------------------------- | ------- | --------------------------------- |
| 1    | Inventory domain, persistence, and unit conversion | Merged  | `feat/inventory-foundation`       |
| 2    | Inventory workspace and stock levels               | Merged  | `feat/inventory-stock-levels`     |
| 3    | Create inventory items                             | Merged  | `feat/inventory-create-item`      |
| 4    | Edit and delete inventory items                    | Merged  | `feat/inventory-edit-item`        |
| 5    | Adjust stock and record movements                  | Review  | `feat/inventory-adjust-stock`     |
| 6    | Stock movement history                             | Pending | `feat/inventory-movement-history` |
| 7    | BOM slot management                                | Pending | `feat/inventory-bom-slots`        |

#### Step 1 — Inventory foundation

Merged in [PR #45](https://github.com/farkhanmhd/stockrilo/pull/45) at `4bf1225` for [#44](https://github.com/farkhanmhd/stockrilo/issues/44). The public client supports session validation, inventory CRUD, stock adjustments, movement history, and BOM slots independently of React. Schema v7, unit conversion, and stock status helpers are available for the workspace.

The final review found no outstanding issues. All 175 affected tests passed across eight files, including 51 Inventory tests. Project checks, typecheck, and build passed. Workspace browser verification followed in Step 2.

#### Step 2 — Inventory workspace and stock levels

Merged into local `main` in `046ffdf` and `ee11dd8`. The workspace at `/app/inventory` introduced summary cards, stock levels, movement history, and BOM slot tabs. Search and status filters work together without changing summary totals. Clear search and select **All statuses** to reset the view.

The final review found no outstanding issues. All 115 focused tests passed, along with Inventory and Users browser workflows, responsive checks in both languages and themes, lint, typechecking, and build.

#### Step 3 — Create inventory items

Merged into local `main` in `a46c100`. Stock levels now uses a compact list. The **Add inventory** dialog uses compound components and TanStack Form. Saving creates one item and one initial movement atomically. The list, summary counts, and history refresh without resetting filters. Failed saves preserve the draft, and a removed BOM slot can be cleared or replaced.

All 60 focused Bun tests passed. Chromium checks covered creation, cancellation, validation, missing slots, retries, repeated submission, persistence, and English and Indonesian layouts. Typecheck, build, and project checks on the committed snapshot passed. Final review found no outstanding issues.

#### Step 4 — Edit and delete inventory

Merged into local `main` in `89a4b78`. The stock list and edit dialog share a delete confirmation. Editing reuses the creation fields and converts the minimum when switching compatible units. Live updates preserve search and status filters. Create, update, and delete use the shared Dynamic Island for success messages.

All 61 focused tests passed. Chromium covered compatible units, invalid drafts, concurrent metadata changes, slot removal, cancellation, failed writes, duplicate submissions, filters, notifications, reload, and retained movement history. Project checks, typecheck, and build passed. Final review found no outstanding issues. The later mobile layout and form spacing changes passed non-test checks but were not visually verified.

#### Step 5 — Adjust stock

**Goal** — Let users add stock, deduct stock, or set an exact balance from the stock list. Each successful adjustment must create exactly one movement.

- Add an accessible **Adjust** action beside Edit and Delete. Open a compound TanStack Form dialog showing the item name, current balance, operation, quantity, compatible unit, and optional note. Default to the item’s display unit. Offer **Damaged** and **Expired** reasons only for deductions.
- Preview the resulting balance as the quantity, unit, operation, or live balance changes. Reuse Inventory’s conversion rules. Require a positive addition or deduction, allow an exact balance of zero, and reject unchanged balances.
- Call `inventoryClient.AdjustStock` through an Inventory hook. Let the existing service validate the latest persisted balance and save the item and movement atomically. Prevent repeated submissions and reuse the request ID on retry. A duplicate request must never trigger a second adjustment.
- Keep the draft open on validation or storage errors. For insufficient stock, show the available quantity returned by the service in a compatible unit. Handle missing items and expired sessions without reporting success.
- On success, close the dialog, show shared Dynamic Island feedback, and refresh balances, status, summary counts, and history without resetting filters. Translate controls, validation, and feedback in English and Indonesian. Leave the full history table and filters for Step 6.

**Acceptance criterion** — With 500 ml available, deducting 0.6 L shows the available 500 ml and leaves stock and history unchanged. Correcting the deduction to 0.5 L saves a zero balance and one movement of −500 ml. Both persist after reload.

**Test coverage when requested** — Cover all operations, compatible and incompatible units, decimal separators, precision limits, deduction reasons, no changes, overdraws, concurrent adjustments, missing items, cancellation, failed writes, retries, duplicate submissions, filter retention, and persistence.

#### Step 6 — Movement history

- Immutable movement table.
- Inventory item and movement type filters.
- Actor, timestamp, signed delta, resulting balance, and notes.
- Historical display for deleted inventory items.

#### Step 7 — BOM slots

- Create, rename, and delete slots.
- Name normalization and duplicate validation.
- Usage counts and deletion protection.
- Default slot integration with inventory forms.

### Milestone 2 — Products integration

- Add `untracked`, `direct`, and `recipe` inventory modes.
- Default existing products to `untracked`.
- Link direct products to finished-good inventory records.
- Introduce recipe lines with inventory item, quantity, compatible unit, and optional slot.
- Preselect the ingredient's default slot when adding a recipe line.
- Clean up affected recipe lines when inventory items are deleted.
- Preserve form scroll position during recipe editing.

### Milestone 3 — Modifiers integration

Implement reusable modifier options and inventory effects.

| Effect    | Behavior                                                  |
| --------- | --------------------------------------------------------- |
| `none`    | No inventory impact                                       |
| `add`     | Consume an additional ingredient                          |
| `replace` | Substitute the ingredient assigned to a matching BOM slot |
| `scale`   | Multiply the quantity assigned to a matching BOM slot     |

- Filter replacement ingredients by matching slot and compatible measurement.
- Support product-specific quantity overrides, exclusions, and disabled consumption.
- Reset affected modifier effects to `none` when their inventory item is deleted.
- Coordinate cross-module cleanup through public clients within a shared transaction.

### Milestone 4 — Checkout and reporting

- Resolve consumption independently for each ordered unit.
- Apply product recipes, modifier effects, and product-specific overrides.
- Normalize and aggregate quantities before deduction.
- Commit payment, transaction records, stock deductions, and movements atomically.
- Leave draft and held orders unchanged.
- Support refunds using historical consumption snapshots.
- Expose inventory information to Dashboard and Reports.

### Future integration acceptance example

A latte has the following recipe.

| Ingredient      | Quantity | BOM slot      |
| --------------- | -------: | ------------- |
| Coffee beans    |     18 g | `coffee_base` |
| Full cream milk |   180 ml | `milk_base`   |
| Sugar syrup     |    20 ml | `sweetener`   |

The customer selects Oat milk, Less sugar, and Extra shot.

| Inventory item  | Final deduction |
| --------------- | --------------: |
| Coffee beans    |            36 g |
| Full cream milk |            0 ml |
| Oat milk        |          180 ml |
| Sugar syrup     |           10 ml |

This becomes a primary acceptance scenario for the connected inventory implementation.

## 6. Validation and acceptance criteria

### Required implementation checks

Only perform explicitly requested testing. Keep focused Bun tests within the requested scope and run the full `bun test` suite only on explicit request. Apply the following checks to each step.

- `bunx ultracite fix <modified-files>`
- `bunx ultracite check <modified-files>`
- `bun run check`
- `bun run typecheck`
- `bun run build` for compilation or bundling changes
- `bun run check:i18n` after catalog changes
- `graphify update .` after code changes

### Test coverage by workflow

| Test scope          | Scenarios                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Unit conversion     | Nine supported units, decimal separators, conversion boundaries, incompatible units, precision         |
| Inventory domain    | Creation, metadata updates, deletion, missing records, invalid inputs                                  |
| Stock adjustments   | Add, deduct, set exact, zero balance, exact available quantity, excessive deduction, concurrent writes |
| Movement ledger     | Correct delta, balance, actor, immutability, failed-write rollback                                     |
| BOM slots           | Normalization, duplicates, rename propagation, referenced deletion                                     |
| Persistence         | Dexie v6 migration, database reopening, existing data preservation                                     |
| Browser workflows   | CRUD, filters, dialogs, cancellation, reload, keyboard navigation, mobile layouts                      |
| Future integrations | Direct deduction, recipe consumption, replacement, scaling, overrides, refunds                         |

Use `$playwright-cli` for explicitly requested browser workflows and visual checks. Use only `http://localhost:5173`. If unavailable, ask the user to start the app and continue independent work.

### Milestone 1 definition of done

- [ ] Inventory works offline and survives reloads.
- [x] All nine units follow the confirmed conversion rules.
- [x] Excessive deductions are rejected without changing stored data.
- [x] Every stock change has an accurate, immutable movement record.
- [x] Metadata changes preserve existing stock quantities.
- [x] BOM slots can be reused safely by future consumers.
- [x] Products and Modifiers can retrieve inventory references through public APIs.
- [x] Existing business data remains intact.
- [ ] English and Indonesian catalogs are complete.
- [ ] Steps 4–7 pass project validation, final review, and any explicitly requested tests and browser or visual checks.
- [ ] The user has merged all seven reviewed features into local `main`.

## 7. Skills to Use

| Skill                 | Purpose                                                                       |
| --------------------- | ----------------------------------------------------------------------------- |
| `graphify`            | Discover dependencies and maintain the knowledge graph                        |
| `modular-monolith`    | Define module boundaries, contracts, and transactional ownership              |
| `ponytail`            | Keep implementation focused and avoid unnecessary abstractions                |
| `karpathy-guidelines` | Maintain explicit assumptions and verifiable changes                          |
| `ultracite`           | Enforce project linting, formatting, and TypeScript standards                 |
| `composition-pattern` | Compose reusable React components                                             |
| `shadcn`              | Reuse existing Base UI components and semantic variants                       |
| `ui-taste`            | Preserve Stockrilo's visual language                                          |
| `antislop`            | Maintain consistent, purposeful interface design                              |
| `code-reviewer`       | Review the complete feature diff after implementation and each round of fixes |
| `playwright-cli`      | Verify critical browser workflows and responsive presentation                 |

## 8. Additional defaults and boundaries

- Use the existing session-validation pattern. Introduce granular inventory permissions alongside the shared permission implementation.
- Preserve existing category metadata for search. New items use an empty category. Keep category and item type out of the forms.
- Use stable BOM slot IDs and prevent deletion of referenced slots.
- Preserve movement history through soft deletion and historical snapshots.
- Defer configurable package sizes, custom units, costing, valuation, purchase orders, suppliers, and multi-location inventory.
- Keep `reference.html` read-only.

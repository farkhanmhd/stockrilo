<!-- BEGIN:ultracite-agent-rules -->

# Ultracite

This project lints and formats its code with Ultracite, which runs Bun. The linter enforces the rules, so they aren't listed here. Run it and fix what it reports.

## Commands

- `bunx ultracite fix` formats the code and applies the fixes the linter can make itself.
- `bunx ultracite check` reports what's left and changes nothing.
- `bunx ultracite doctor` checks the setup when a command won't run.

`fix` and `check` take file paths, such as `bunx ultracite fix src/app.ts`. Use these commands instead of calling the linter or formatter directly, so the project's config applies.

## After you edit code

1. Run `fix` on the files you changed. Don't format by hand or with another tool.
2. Change the code to resolve whatever it still reports.
3. Run `check` on those files before you call the work done.

Leave problems in code you didn't touch, and say that you saw them.

## Fixing what it reports

- Fix the code, not the report. Write it the way the rule asks. Rewording a comment, renaming something or splitting a string until the rule stops matching isn't a fix.
- Don't add a disable comment, change the lint config, or use `any` or a type assertion to get past a rule, unless you're asked to.
- When a rule reports a bug, such as a promise nobody awaits, fix the behavior instead of hiding it.
- If a fix would change what the code does and that may not be wanted, stop and ask. Adding a hook dependency changes when an effect runs, making a lazy `import()` static changes when a module loads, and hoisting a regex with the `g` flag shares its position between calls.
- If the usual fix doesn't fit, leave the code and say why: a TODO that's still true, a long function that reads clearly from top to bottom, an order the code depends on.
- Make a clickable `<div>` a `<button>` or a link. Don't give the `<div>` a `role` and a key handler.
- Break an import cycle by moving the shared code into a module both sides import.

Configuration, presets and upgrades are covered by the `ultracite` skill, if you have it, and by https://www.ultracite.ai/llms.txt.

<!-- END:ultracite-agent-rules -->


# Frontend Agent Instructions

Applies to the entire Stockrilo frontend repository.

## Next inventory step

Steps 1–5 are merged into local `main`. For [Step 6 — Movement history](./inventory-module-plan.md#step-6--movement-history), start `feat/inventory-movement-history` from local `main`. Extend the existing paginated history with item and movement type filters, actor details, and notes. Preserve plain-text movement types, signed quantities, and 24-hour timestamps. Keep the balance column out of the list.

## Module-feature branches

- Use one fresh branch from local `main` per module feature or fix. Name it `feat/<module>-<feature>` in lowercase kebab-case, for example `feat/products-create-product`. Continue on the same branch for that feature's tests, review, and fixes.
- Leave the reviewed feature on its branch for the user to merge before starting the next feature from local `main`. Keep unrelated work and existing staged changes intact.
- Never commit, push, or merge automatically. The user handles these operations. Only perform one of these operations if the user explicitly requests it. Create GitHub issues or pull requests only when explicitly requested. No issue number is required in branch names or commit messages.

## Default development workflow

A request to implement a feature or fix authorizes implementation, non-test validation, review, and fixes. Proceed through these steps without asking for approval. Respect narrower requests such as plan-only, test-only, or review-only.

**Testing is opt-in.** Only add, modify, run, or rerun tests when the user explicitly requests testing for the current task. This includes regression tests, manual browser testing, Playwright workflows, and visual checks. Stay within the requested scope. Otherwise, proceed without asking about tests. Formatting, linting, typechecking, builds, translation checks, and code review still follow the normal workflow.

1. **Implement** the requested behavior on its feature branch. In written plans, identify affected workflows, any requested tests, and the review skill under **Skills to Use**.
2. **Validate** under **Validation**. Apply **Testing Standards** only to explicitly requested tests.
3. **Review** the complete feature diff against `main` with `$code-reviewer`, including committed, staged, unstaged, and new feature files. Check the request, project rules, and any available test results.
4. **Resolve and repeat**. Fix valid findings and regressions. Explain dismissed findings with evidence. After each round of fixes, rerun affected checks and any requested tests and review the complete diff again. Continue until all required checks and requested tests pass and no valid findings remain.
5. **Report** the feature branch, changes, validation results, any requested test results, review outcome, and any blockers or unverified work. Leave changes unstaged on the feature branch for the user. Never overwrite unrelated changes or bypass failed checks.

## Development server and testing

- Use `$playwright-cli` for explicitly requested browser workflows and visual checks. Skip browser work for changes without browser-visible behavior.
- Never start or restart the app yourself. Use only `http://localhost:5173`. Do not probe the server before testing or poll it unless explicitly requested. If unavailable, ask the user to start it and continue any independent work.

## Project Context

- **`reference.html` is read-only.** Consult it only to understand the prototype’s design, behavior, and workflows. Implement all features and fixes in the React app. Never edit, format, regenerate, or run auto-fixes on `reference.html`, even when lint or validation reports issues in it.
- Use Bun for package management and project scripts.
- Stack: React 19, TypeScript, Vite, Tailwind CSS 4, and shadcn with Base UI (`base-luma`). This is a client-rendered application, not Next.js.
- Reuse `src/components/ui` components, existing module and shared hooks, and `src/lib` utilities before adding new ones.
- Follow `components.json` for component aliases (`@/components`, `@/components/ui`, `@/hooks`, `@/lib`, `@/lib/utils`), styling, and Hugeicons. Use existing theme tokens in `src/index.css`.
- **Design System & Component Variants**: Do not use ad-hoc custom color classes (such as hardcoded `border-amber-500/30`, `bg-blue-500/15`, etc.). Always use design system semantic tokens (`primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `foreground`, etc.). If styling a shadcn/Base UI component (like `Button`, `Badge`, `Alert`, `Card`), always use the standard component `variant` (e.g., `variant="secondary"`, `variant="destructive"`, `variant="outline"`).
- **Loading States & Skeletons**: Render loading skeletons (`Skeleton`) only for dynamic data/values — never replace an entire component, card, form, or page with a skeleton. Static content (labels, headings, table headers, layouts, and controls) must always remain visible while data is loading.
- Keep changes scoped to the request; avoid unrelated refactors and dependency additions.

## Codebase discovery: Graphify first

- Read the Graphify skill before investigating project code.
- For architecture, symbol discovery, dependencies, callers, and data flow, query Graphify before using text search:
  `graphify query "<question>"`
- Use `graphify path` or `graphify explain` for relationship and symbol questions.
- Do not use grep, rg, find, or directory scans as the initial codebase discovery method.
- After Graphify identifies relevant files, read those files directly to verify the current implementation.
- Targeted text search is allowed only when Graphify fails, lacks the needed information, or an exact literal is required. State the reason before falling back.
- If the graph is missing or stale, report it and follow the Graphify skill's build/update workflow.
- Apply this workflow to delegated agents and include it in their task instructions.

Keep `graphify-out/graph.json` available and updated so agents can actually follow the rule.

## Skill selection

Before starting each task:

1. Review the available global and project skill descriptions.
2. Match skills to the user's intended outcome, task scope, technology, and constraints. Do not match on keywords alone.
3. Read the `SKILL.md` for each relevant skill before acting. Always load explicitly requested skills.
4. Use the smallest set of skills that fully covers the task, including any mandatory prerequisite skills.
5. Briefly state which skills you are using and why.
6. When writing a plan (e.g. `/plan` or an implementation plan artifact), include an explicit **Skills to Use** section listing each skill that will be applied during execution and why.
7. Reassess skill selection if the task changes or new information reveals another relevant skill.

Follow the environment's skill discovery mechanism. If project skills are not listed, check the repository's documented skill locations and `AGENTS.md` guidance.

If a required skill is unavailable, state the limitation and continue with the best available approach when possible.

Apply this process to delegated agents and include relevant skill paths in their task instructions.

User instructions and higher-priority instructions take precedence over skill guidance.

## Token efficiency

- Select skills from their descriptions before reading `SKILL.md`.
- Load only skills directly needed for the current task, plus mandatory prerequisites.
- Do not reread a skill already loaded in this conversation unless it changed or relevant instructions are unavailable.
- Read supporting references only when needed.
- Prefer focused queries and file excerpts over broad dumps.
- Keep updates and final responses concise.
- Do not repeat checks unless changes or failures justify it.

## Subagent delegation

- Deploy subagents in parallel when a request splits into independent, non-interfering tasks (e.g., separate modules, disjoint files, or parallel research vs. implementation).
- Give each subagent a clear scope (owned files, goal, and expected output) and include the Graphify-first and skill-selection rules in its instructions.
- Avoid delegating tightly coupled edits to the same files; handle sequential or shared-file changes in a single agent.

## Skills to Use

Read the relevant `SKILL.md` before applying a skill. Global paths below are relative to the current user's home directory; expand `~` when reading them. These are references to installed skills, not copies. If a global skill is unavailable on another machine, report that and continue using the project rules and available local skills.

| Skill                 | When to use                                                                                       | Location                                          |
| --------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| ponytail              | Coding, fixes, refactoring, and dependency decisions; choose the smallest complete solution.      | `~/.agents/skills/ponytail/SKILL.md`              |
| karpathy-guidelines   | Writing or reviewing code; keep assumptions explicit and changes verifiable.                      | `~/.agents/skills/karpathy-guidelines/SKILL.md`   |
| ultracite             | TypeScript/React changes, formatting, linting, and oxlint/oxfmt configuration.                    | `~/.agents/skills/ultracite/SKILL.md`             |
| shadcn                | Adding, composing, styling, or debugging shadcn/Base UI components.                               | `~/.agents/skills/shadcn/SKILL.md`                |
| ui-taste              | Building, restyling, or reviewing user-facing interfaces; respect the existing product design.    | `~/.agents/skills/ui-taste/SKILL.md`              |
| antislop              | UI generation and review; follow the skill's mode-selection instructions.                         | `~/.agents/skills/antislop/SKILL.md`              |
| design-auditor        | Requested UI/accessibility audits, contrast, responsive behavior, forms, and interaction reviews. | `~/.agents/skills/design-auditor/SKILL.md`        |
| composition-pattern   | Required whenever writing or modifying React components.                                          | `~/.agents/skills/composition-pattern/SKILL.md`   |
| animation-performance | Adding or troubleshooting animation performance.                                                  | `~/.agents/skills/animation-performance/SKILL.md` |
| code-reviewer         | Review the full feature diff before handoff and repeat after fixes.                               | `~/.agents/skills/code-reviewer/SKILL.md`         |
| playwright-cli        | Browser interaction and verification of frontend flows.                                           | `~/.agents/skills/playwright-cli/SKILL.md`        |

Load skills according to the task, rather than reading every skill for every change. Use `framer-motion-react` only when working with Framer Motion; it is not currently a project dependency. Use `react-seo-skills` only for explicit public-page SEO work. Both are available under `~/.agents/skills/<skill-name>/SKILL.md`.

Project rules and explicit user instructions take precedence over general skill recommendations. Do not migrate linting backends or change the UI architecture just because a skill describes another option.

## Testing Standards

These standards apply only when the user explicitly requests testing. Select cases based on the affected behavior and the requested scope.

### Coverage and edge cases

Every test suite must cover relevant edge cases for each behavior it verifies. Pair the normal path with separate, clearly named cases for boundaries, invalid inputs, and failure or recovery paths where applicable. Assert the expected result and any state that must remain unchanged. For a bounded value, test both limits and values immediately outside them.

- **Unit tests** cover business rules, calculations, validation, and utilities. For tax rates, cover 0%, 100%, out-of-range values, decimal separators, and malformed input. For money, check rounding boundaries.
- **Integration tests** exercise client, service, and repository interactions. Verify IndexedDB defaults, writes, and reads after reopening the database. Cover missing records, rapid updates, and failed writes. Check that unrelated fields survive partial updates.
- **Component tests** verify rendered values, callbacks, accessible names, keyboard navigation, and focus. Cover loading, empty, disabled, error, and recovery states. Check that disabled controls cannot change data and static labels remain visible during loading.
- **End-to-end tests** use Playwright for critical workflows. Verify navigation, form submission, and persistence after reload. Include cancellation, repeated actions, and back navigation on mobile and desktop. For Settings, run `bun scripts/settings-browser.js` with Vite running and a Playwright CLI session open on the app. This runs separately from `bun test`.
- **Regression tests** cover reproducible bugs within the requested scope. Reproduce the failure, add a test that fails on the original behavior, and confirm it passes with the fix. Include a nearby edge case to check that the fix preserves related behavior.
- **Visual checks** compare before-and-after screenshots at 375px, 600px, 601px, 768px, and 1280px in light and dark modes, in English and Indonesian. Use the same data, viewport height, and UI state for each pair. Check long translations, empty and overflowing lists, focus indicators, and the last reachable item. Preserve the existing appearance unless the task requests a visual change.

### Organization and test integrity

- Use Bun's built-in `bun:test` runner. Follow the existing `scripts/<feature>.test.ts` or `scripts/<feature>.test.tsx` convention. Name standalone Playwright scripts `scripts/<feature>-browser.js` and document how to run them.
- Keep tests focused on observable behavior and respect module boundaries. Reuse existing tools and avoid unnecessary dependencies. Do not introduce a test framework for documentation-only work.
- Use deterministic fixtures and isolated browser contexts or test databases. Control time where relevant, restore mocks, and clean up test data even after failures. Never depend on test order, production data, or a developer's saved preferences.
- Never skip, disable, delete, or weaken tests just to make validation pass. Update expectations only for intentional behavior changes and explain why.

## Validation

- When the user requests testing, run focused tests within scope. Run the full `bun test` suite only if the user explicitly requests the full suite.
- Run `bun run check` and `bun run typecheck` before finishing. Scoped checks do not replace project checks. Run `bun run build` when changes affect compilation or bundling.
- Run `bun run check:i18n` after catalog changes.
- Run `graphify update .` when code files change.
- Report each failed or blocked check, its cause if known, and what remains unverified. Fix regressions introduced by the change and rerun affected checks. Distinguish pre-existing failures from new ones. Never report incomplete validation as passed.
- Avoid running whole-project auto-fixes that rewrite unrelated files.

---

# Oxlint, Oxfmt & Ultracite Code Standards

This project enforces strict code quality and formatting standards using **oxlint** (`oxlint.config.ts`: `ultracite/oxlint/{core, react, vitest, shadcn, anti-slop}` with type-aware linting) and **oxfmt** (`oxfmt.config.ts`: `ultracite/oxfmt`) via **Ultracite**.

## Quick Reference Commands

- **Format & fix**: `bun run fix` (or `bunx ultracite fix <files>`)
- **Check for issues**: `bun run check` (or `bunx ultracite check <files>`)
- **Run all tests**: `bun test`
- **Typecheck**: `bun run typecheck`
- **Diagnose setup**: `bunx ultracite doctor`

Run `bun run check` before finishing code changes.

---

## 1. Syntax, Style & Structure

### Control Flow & Blocks

- **Always use block statements** (`useBlockStatements`): Every `if`, `else`, `for`, and `while` statement MUST be wrapped in curly braces `{ ... }`, even for single-line statements or early returns.
- **No nested ternaries** (`noNestedTernary`): Never nest ternary expressions (`a ? b : c ? d : e`). Extract conditionals into well-named variables, `if` statements, or separate components.
- **No useless else** (`noUselessElse`): Avoid `else` blocks after `return`, `throw`, or `continue`.
- **Use collapsed else-if** (`useCollapsedElseIf`): Write `else if` instead of nesting an `if` inside an `else` block.
- **No Yoda expressions** (`noYodaExpression`): Place constants on the right side of comparisons (e.g. `status === "active"`, not `"active" === status"`).
- **No increment/decrement unary operators** (`noIncrementDecrement`): Use `count += 1` or `count + 1` instead of `count++` or `count--`.
- **Prefer `for...of`** (`useForOf`): Use `for...of` loops instead of `.forEach()` or index-based `for` loops where appropriate.

### Types & Declarations

- **Strictly avoid `any` and `unknown`**:
  - `noExplicitAny`: Never use `any`.
  - Prefer strong, specific TypeScript interfaces/types or inferred types from API schemas.
  - Do not leave untyped catches or untyped parameters.
- **Consistent type definitions** (`useConsistentTypeDefinitions`): Prefer `interface` for object shapes and data contracts.
- **Type-only imports and exports** (`useImportType`, `useExportType`): Use `import type { ... }` and `export type { ... }` when importing or exporting types.
- **Const assertions** (`useAsConstAssertion`): Use `as const` for literals and immutable configurations.
- **No TypeScript enums** (`noEnum`): Use `as const` union objects/types instead of TypeScript `enum`s.
- **Declaration keywords**: Always prefer `const` over `let`. Never use `var`. Only use `let` when reassignment is strictly required.

---

## 2. React & JSX Standards

### Hooks & Handlers

- **Hook ownership**: Place domain-specific React hooks in `src/modules/<domain>/hooks/`, even when several screens consume them. For example, import `useSettings` from `@/modules/settings/hooks/use-settings`. Reserve `src/hooks/` for shared, domain-independent hooks.
- Module hooks access domain data through the module’s public client. Keep repositories, services, and direct database queries out of hooks and components. Cross-module business operations must use public clients.

- **Forms**: Use TanStack Form (`@tanstack/react-form`) for every new or modified form, including dialogs and inline editors. Manage field values, validation, and submission through the form API.
- **Components**: Read and apply `$composition-pattern` before writing or modifying any React component.
- **TanStack Form subscriptions**: Never use the deprecated `useStore` hook. Import `useSelector` from `@tanstack/react-form` and subscribe to the specific state needed, for example `useSelector(form.store, (state) => state.isSubmitting)`.
- **Top-level hooks only** (`useHookAtTopLevel`): Never call hooks conditionally or within loops.
- **Exhaustive dependencies** (`useExhaustiveDependencies`): Correctly declare all dependencies in dependency arrays (`useMemo`, `useCallback`, `useEffect`).
- **Wrap event handlers in `useCallback`**:
  - To prevent re-rendering and avoid JSX prop rebinds (`noJsxPropsBind`), always memoize event handlers with `useCallback`.
  - Pass stable handlers to child components instead of inline arrow functions whenever passing down props.

### TanStack Form fields

Use `form.Field` and the shared components from `@/components/ui/field` for text inputs, selects, switches, dropdowns, and grouped controls. Each control should render a `Field`, an associated `FieldLabel`, and a `FieldError` slot, directly or through a shared wrapper. For a group such as a PIN keypad, use a native `fieldset` and `legend` in place of a single input label. Keep partial PIN digits inside the keypad and pass only complete entries to the form.

Use the same invalid state for the wrapper and control. Link visible errors with `aria-describedby`. Use the control's value callback for non-text inputs and preserve its keyboard and focus behavior.

Write each text field as a separate component. Read shared state from the form hook and use `useFieldOnChange()` to adapt `field.handleChange`. Inside `form.Field`, use the same touched-and-invalid check for `data-invalid` and `aria-invalid`. While the initial value loads, replace only the input with a skeleton. Keep the label and error slot in place.

Follow this pattern for new and modified text fields. In application code, translate the example label `Nama Kategori` with `useTranslation()`.

```tsx
function CategoryFormName({ autoFocus, placeholder }: TextPartProps) {
  const {
    state: { form, isLoading, isSubmitting },
  } = useCategoryForm();
  const { onFieldChange } = useFieldOnChange();

  return (
    <form.Field name="name">
      {(field) => {
        const isInvalid =
          field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field className="gap-1.5 text-left" data-invalid={isInvalid}>
            <FieldLabel htmlFor={field.name}>Nama Kategori</FieldLabel>
            {isLoading ? (
              <Skeleton className="h-9 w-full rounded-md" />
            ) : (
              <Input
                aria-invalid={isInvalid}
                autoComplete="off"
                autoFocus={autoFocus}
                disabled={isSubmitting}
                id={field.name}
                name={field.name}
                onChange={onFieldChange(field.handleChange)}
                placeholder={placeholder}
                value={field.state.value}
              />
            )}
            <FieldError errors={field.state.meta.errors} />
          </Field>
        );
      }}
    </form.Field>
  );
}
```

### JSX Structure & Components

- **Function components only** (`useReactFunctionComponents`): Use standard function declarations or arrow function components. No class components.
- **No nested component definitions** (`noNestedComponentDefinitions`): Never declare a React component inside another React component's body. Extract sub-components (such as list items or rows) to the module level.
- **No array index as key** (`noArrayIndexKey`): In iterable renders (`.map()`), always use stable unique IDs (`item.id`, `item.key`) for the `key` prop. NEVER use the array index as the key.
- **Self-closing elements** (`useSelfClosingElements`): Components and HTML tags without children must be self-closing (e.g. `<Button />`).
- **Children nesting** (`noChildrenProp`): Pass children between opening and closing tags, not via the `children` prop.
- **React 19 ref as prop** (`noReactForwardRef`): Pass `ref` directly as a prop; do not use `React.forwardRef`.

---

## 3. Suspicious & Correctness Rules

### Conditions & Type-Aware Narrowing

- **No unnecessary conditions**: Do not check conditions that statically evaluate to constant truthiness or falsiness.
- **No leaked renders** (`noLeakedRender`): Avoid `boolean && <Component />` when the left operand can evaluate to `0`, `""`, or `NaN`. Use explicit ternaries (`condition ? <Component /> : null`) or strict boolean casts (`Boolean(value) && <Component />`).
- **No useless fragments** (`noUselessFragments`): Do not wrap single children in `<>...</>`.
- **No unused variables or imports** (`noUnusedVariables`, `noUnusedImports`): Clean up all unused variables, parameters, and imports.

---

## 4. Accessibility (a11y) & HTML Semantics

- **Explicit button type** (`useButtonType`): Every `<button>` element MUST specify an explicit `type` attribute (`type="button"`, `type="submit"`, or `type="reset"`).
- **Interactive elements & keyboards** (`useKeyWithClickEvents`, `useKeyWithMouseEvents`): When assigning click handlers, provide keyboard listeners (`onKeyDown`) and accessible ARIA attributes.
- **Semantic HTML** (`useSemanticElements`): Use `<button>`, `<dialog>`, `<nav>`, `<aside>`, `<header>`, etc., instead of clickable `<div>` elements with roles.
- **Image alt text** (`useAltText`): Always provide meaningful `alt` text for images.

---

## 5. Assist & Formatting Conventions

- **Sorted Tailwind classes**: `oxfmt` (`sortTailwindcss`) enforces sorting Tailwind CSS utility classes inside `className` and helper functions (`cn`, `clsx`, `cva`, `tw`, `twMerge`, `twJoin`, `tv`).
- **Sorted imports**: `oxfmt` (`sortImports`) sorts imports automatically.
- **Sorted `package.json`**: `oxfmt` (`sortPackageJson`) keeps `package.json` keys sorted.
- Always define a named `<ClassName>Contract` interface before each domain repository, service, controller, and client class. Declare its public methods explicitly and use `class UsersService implements UsersServiceContract` as the pattern. Type dependencies against their interfaces. Keep internal contracts private to the module and expose the client contract through its public entry point.
- Use PascalCase for all domain module methods, including private methods, across repositories, services, controllers, and clients. Match contract declarations, implementations, and call sites (e.g. `GetById`, `CreateInitialOwner`). Preserve language-required names and external API names. Keep standalone helpers and properties in their existing style.
- **Kebab-case file naming**: Name component and utility files in kebab-case (e.g. `inventory-list.tsx`).

---

## Summary Checklist Before Completion

1. [ ] Wrap every `if`/`else` with `{}` block statements.
2. [ ] Ensure no nested ternary expressions exist.
3. [ ] Event handlers wrapped in `useCallback`; no inline arrow functions in JSX lists.
4. [ ] No `any` or `unknown` types.
5. [ ] Iterables use unique IDs for `key` (never array indices).
6. [ ] Buttons have explicit `type` attributes.
7. [ ] Run `bunx ultracite fix <modified-files>` to auto-format and fix lint issues.
8. [ ] Cover relevant edge cases and regressions.
9. [ ] Run only explicitly requested tests.
10. [ ] Run `bun run check` and `bun run typecheck`.
11. [ ] Run `bun run build` for compilation or bundling changes and `bun run check:i18n` for catalog changes.
12. [ ] Complete browser and visual checks only if explicitly requested.
13. [ ] Run `graphify update .` if code files were modified.
14. [ ] For feature work, repeat review, fixes, and validation until clean. Leave changes on the feature branch for the user to commit, push, and merge.
15. [ ] Report the branch, review results, any requested test results, any blockers, and what remains unverified.

## Translation rules

- Always add or update every translatable static string in **both** `src/i18n/locales/en.json` and `src/i18n/locales/id.json` in the same change. Never hardcode user-facing copy in JSX, configuration, or application logic. This includes headings, buttons, placeholders, tooltips, accessibility labels, validation messages, notifications, confirmations, receipts, and metadata.
- Keep both catalogs identical in key paths and nesting. English defines the structure. Group semantic camelCase keys by the owner of the text.
  - Use `pages.<page>` for page-specific text, with sections where useful, such as `pages.landing.hero.heading`.
  - Use `layouts.sidebar` and `layouts.siteHeader` for navigation and layout controls.
  - Use `components.<component>` for reusable components, such as `components.registerDemo.checkout`.
  - Use `common` only for shared text with the same meaning across contexts. Use `metadata` for document titles and descriptions.
- Use `useTranslation()` at render time in React. Store stable IDs or translation keys in data, never translated labels. Keep user-entered content and business records out of the catalogs.
- Translate full messages with matching named `{{placeholders}}` and markup in both languages. Keep quantities, currency and business data independent of language.
- Never fill a missing translation by copying English. Review identical values for legitimate shared terms or names and check Indonesian meaning in context.
- Run `bun run check:i18n` after catalog changes. Verify both languages during requested browser checks.

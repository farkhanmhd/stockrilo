import { resolve, sep } from "node:path";
import ts from "typescript";

const TEST_FILE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/gu;

function escapeRegex(value: string) {
  return value.replace(REGEX_SPECIAL_CHARS, "\\$&");
}

function isAppSourceFile(fileName: string, srcRoot: string) {
  const normalized = resolve(fileName);
  return (
    normalized.startsWith(`${srcRoot}${sep}`) &&
    !TEST_FILE_PATTERN.test(normalized)
  );
}

function getLiteralStrings(type: ts.Type): string[] | null {
  if (type.isStringLiteral()) {
    return [type.value];
  }
  if (type.isNumberLiteral()) {
    return [String(type.value)];
  }
  if (type.isUnion()) {
    const values: string[] = [];
    for (const part of type.types) {
      const partValues = getLiteralStrings(part);
      if (!partValues) {
        return null;
      }
      values.push(...partValues);
    }
    return values;
  }
  return null;
}

function unwrapExpression(node: ts.Expression): ts.Expression {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function recordTemplate(
  node: ts.TemplateExpression,
  checker: ts.TypeChecker,
  exactKeys: Set<string>,
  patterns: RegExp[]
) {
  let prefixes: string[] | null = [node.head.text];
  let regexSource = `^${escapeRegex(node.head.text)}`;

  for (const span of node.templateSpans) {
    const spanValues = getLiteralStrings(
      checker.getTypeAtLocation(span.expression)
    );
    if (prefixes && spanValues && spanValues.length > 0) {
      const next: string[] = [];
      for (const prefix of prefixes) {
        for (const value of spanValues) {
          next.push(`${prefix}${value}${span.literal.text}`);
        }
      }
      prefixes = next;
    } else {
      prefixes = null;
    }

    if (spanValues && spanValues.length > 0) {
      regexSource += `(?:${spanValues.map(escapeRegex).join("|")})`;
    } else {
      regexSource += ".+";
    }
    regexSource += escapeRegex(span.literal.text);
  }

  if (prefixes) {
    for (const key of prefixes) {
      exactKeys.add(key);
    }
    return;
  }

  patterns.push(new RegExp(`${regexSource}$`, "u"));
}

function getIndexedAccessLiterals(
  node: ts.Expression,
  checker: ts.TypeChecker
): string[] | null {
  if (!ts.isIdentifier(node)) {
    return null;
  }
  const decl = checker.getSymbolAtLocation(node)?.valueDeclaration;
  if (!(decl && ts.isVariableDeclaration(decl) && decl.type)) {
    return null;
  }
  if (!ts.isIndexedAccessTypeNode(decl.type)) {
    return null;
  }
  let { objectType } = decl.type;
  while (ts.isParenthesizedTypeNode(objectType)) {
    objectType = objectType.type;
  }
  if (!ts.isTypeQueryNode(objectType)) {
    return null;
  }
  const targetDecl = checker.getSymbolAtLocation(
    objectType.exprName
  )?.valueDeclaration;
  if (
    !(
      targetDecl &&
      ts.isVariableDeclaration(targetDecl) &&
      targetDecl.initializer
    )
  ) {
    return null;
  }
  const init = unwrapExpression(targetDecl.initializer);
  if (!ts.isArrayLiteralExpression(init)) {
    return null;
  }
  const values: string[] = [];
  for (const el of init.elements) {
    if (ts.isStringLiteral(el) || ts.isNoSubstitutionTemplateLiteral(el)) {
      values.push(el.text);
    } else {
      return null;
    }
  }
  return values;
}

function recordExpression(
  rawNode: ts.Expression,
  checker: ts.TypeChecker,
  exactKeys: Set<string>,
  patterns: RegExp[]
) {
  const node = unwrapExpression(rawNode);

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    exactKeys.add(node.text);
    return;
  }

  if (ts.isConditionalExpression(node)) {
    recordExpression(node.whenTrue, checker, exactKeys, patterns);
    recordExpression(node.whenFalse, checker, exactKeys, patterns);
    return;
  }

  if (ts.isTemplateExpression(node)) {
    recordTemplate(node, checker, exactKeys, patterns);
    return;
  }

  const literalValues =
    getLiteralStrings(checker.getTypeAtLocation(node)) ??
    getIndexedAccessLiterals(node, checker);
  if (literalValues) {
    for (const key of literalValues) {
      exactKeys.add(key);
    }
  }
}

function isTranslationCall(node: ts.CallExpression) {
  if (ts.isIdentifier(node.expression)) {
    return node.expression.text === "t";
  }
  if (ts.isPropertyAccessExpression(node.expression)) {
    return node.expression.name.text === "t";
  }
  return false;
}

function isTransTag(tagName: ts.JsxTagNameExpression) {
  return ts.isIdentifier(tagName) && tagName.text === "Trans";
}

function recordTransAttributes(
  attributes: ts.JsxAttributes,
  checker: ts.TypeChecker,
  exactKeys: Set<string>,
  patterns: RegExp[]
) {
  for (const attr of attributes.properties) {
    if (
      !(ts.isJsxAttribute(attr) && ts.isIdentifier(attr.name)) ||
      attr.name.text !== "i18nKey" ||
      !attr.initializer
    ) {
      continue;
    }

    if (ts.isStringLiteral(attr.initializer)) {
      exactKeys.add(attr.initializer.text);
    } else if (
      ts.isJsxExpression(attr.initializer) &&
      attr.initializer.expression
    ) {
      recordExpression(
        attr.initializer.expression,
        checker,
        exactKeys,
        patterns
      );
    }
  }
}

export function collectTranslationUsage(
  program: ts.Program,
  srcRoot = resolve("src")
) {
  const checker = program.getTypeChecker();
  const exactKeys = new Set<string>();
  const patterns: RegExp[] = [];

  function visit(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      isTranslationCall(node) &&
      node.arguments.length > 0
    ) {
      const [firstArg] = node.arguments;
      if (firstArg && !ts.isSpreadElement(firstArg)) {
        recordExpression(firstArg, checker, exactKeys, patterns);
      }
    } else if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      isTransTag(node.tagName)
    ) {
      recordTransAttributes(node.attributes, checker, exactKeys, patterns);
    }

    ts.forEachChild(node, visit);
  }

  for (const sourceFile of program.getSourceFiles()) {
    if (
      !sourceFile.isDeclarationFile &&
      isAppSourceFile(sourceFile.fileName, srcRoot)
    ) {
      visit(sourceFile);
    }
  }

  return (key: string) =>
    exactKeys.has(key) || patterns.some((pattern) => pattern.test(key));
}

export function createAppProgram(configPath = resolve("tsconfig.app.json")) {
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configFile.error) {
    throw new Error(
      ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n")
    );
  }
  const parsed = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    resolve(configPath, "..")
  );
  return ts.createProgram(parsed.fileNames, parsed.options);
}

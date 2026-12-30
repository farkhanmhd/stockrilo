import { readFileSync } from "node:fs";
import { z } from "zod";
import {
  collectTranslationUsage,
  createAppProgram,
} from "./translation-usage.ts";

function tokens(value: string) {
  return [
    ...value.matchAll(/\{\{\s*(?<variable>[^{}]+?)\s*\}\}|<\/?[\w-]+\s*\/?>/gu),
  ]
    .map((match) => match.groups?.variable ?? match[0])
    .sort((a, b) => a.localeCompare(b))
    .join(", ");
}

function isGroup(
  value: z.core.JSONType
): value is Record<string, z.core.JSONType> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function checkTranslations(
  en: z.core.JSONType,
  id: z.core.JSONType,
  isKeyUsed?: (key: string) => boolean
) {
  const errors: string[] = [];
  const identical: string[] = [];
  function compareMessages(source: string, target: string, path: string) {
    if (!(source.trim() && target.trim())) {
      errors.push(`Empty translation at ${path}`);
    } else if (tokens(source) !== tokens(target)) {
      errors.push(
        `Placeholder or markup mismatch at ${path} (en: ${tokens(source)}, id: ${tokens(target)})`
      );
    } else if (source === target) {
      identical.push(path);
    }
    if (isKeyUsed && !isKeyUsed(path)) {
      errors.push(`Unused translation key: ${path}`);
    }
  }
  function visit(source: z.core.JSONType, target: z.core.JSONType, path = "") {
    if (typeof source === "string" && typeof target === "string" && path) {
      compareMessages(source, target, path);
      return;
    }
    if (!(isGroup(source) && isGroup(target))) {
      errors.push(`Expected matching groups or strings at ${path}`);
      return;
    }
    const keys = new Set([...Object.keys(source), ...Object.keys(target)]);
    if (keys.size === 0) {
      errors.push(`Empty group at ${path}`);
    }
    for (const key of keys) {
      const child = path ? `${path}.${key}` : key;
      if (!Object.hasOwn(source, key)) {
        errors.push(`Extra key in id.json: ${child}`);
      } else if (Object.hasOwn(target, key)) {
        visit(source[key], target[key], child);
      } else {
        errors.push(`Missing key in id.json: ${child}`);
      }
    }
  }
  visit(en, id);
  return { errors, identical };
}

function readLocale(locale: string) {
  return z
    .json()
    .parse(
      JSON.parse(
        readFileSync(
          new URL(`../src/i18n/locales/${locale}.json`, import.meta.url),
          "utf8"
        )
      )
    );
}

if (import.meta.main) {
  const { errors, identical } = checkTranslations(
    readLocale("en"),
    readLocale("id"),
    collectTranslationUsage(createAppProgram())
  );
  if (identical.length) {
    console.warn("Review identical translations:", identical.join(", "));
  }
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  }
}

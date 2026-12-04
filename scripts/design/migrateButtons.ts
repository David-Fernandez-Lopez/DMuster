/*
 * One-off migration of the `.btn` class strings to the RW-10 components:
 * `<button className="btn btn-primary min-h-[44px] …">` → `<Button variant="primary" …>` and
 * `<Link className="btn …">` → `<ButtonLink variant="…" …>`.
 *
 *   npx tsx scripts/design/migrateButtons.ts            # dry run
 *   npx tsx scripts/design/migrateButtons.ts --apply    # rewrites the files
 *
 * Only elements whose `className` is a plain string literal are rewritten; the redundant utilities
 * (size, padding, font, disabled opacity, centring) are dropped because `dm-btn` carries them, and
 * the layout ones (`flex-1`, `w-full`, `shrink-0`…) stay. Anything dynamic (template literals) is
 * listed for hand editing. Imports are added; an import left unused (`Link`) is for lint to flag.
 * Kept as a record of the mapping.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "../../src");
const APPLY = process.argv.includes("--apply");

/** Utilities the `dm-btn` recipe already carries. */
const REDUNDANT = new Set([
  "btn",
  "btn-filled",
  "min-h-[44px]",
  "min-h-[36px]",
  "px-3",
  "px-4",
  "text-ui",
  "text-help",
  "font-semibold",
  "disabled:opacity-60",
  "items-center",
  "justify-center",
  "leading-[44px]",
  "text-center",
]);

type Variant = "primary" | "secondary" | "danger" | "dangerSolid";

/**
 * The variant of a `.btn` class list.
 *
 * @param {string[]} tokens - The classes.
 * @returns {Variant | null} The variant, or null when it is not one of the plain buttons.
 */
function variantOf(tokens: string[]): Variant | null {
  const has = (name: string) => tokens.includes(name);
  if (has("btn-primary")) return "primary";
  if (has("btn-secondary")) return "secondary";
  if (has("btn-no")) return has("btn-filled") ? "dangerSolid" : "danger";
  if (has("btn-maybe")) return has("btn-filled") ? "dangerSolid" : "danger";
  return null;
}

/**
 * Every `.tsx` under a folder.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "generated" || entry === "__fixtures__" ? [] : walk(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

/**
 * The index of the `>` that closes the opening tag starting at `from`, skipping strings and
 * `{…}` expressions (where `=>` and `>` may appear).
 *
 * @param {string} source - The file.
 * @param {number} from - Index of the `<`.
 * @returns {number} Index of the closing `>`, or -1.
 */
function tagEnd(source: string, from: number): number {
  let depth = 0;
  for (let i = from; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      i += 1;
      while (i < source.length && source[i] !== quote) i += source[i] === "\\" ? 2 : 1;
    } else if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === ">" && depth === 0) return i;
  }
  return -1;
}


/**
 * Splits the attributes of an opening tag at top level (outside strings and `{…}`).
 *
 * @param {string} text - The attribute text, e.g. ` onClick={() => go()} disabled`.
 * @returns {string[]} One entry per attribute.
 */
function splitAttributes(text: string): string[] {
  const attrs: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      current += ch;
      if (ch === "\\") {
        current += text[i + 1] ?? "";
        i += 1;
      } else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      current += ch;
    } else if (ch === "{") {
      depth += 1;
      current += ch;
    } else if (ch === "}") {
      depth -= 1;
      current += ch;
    } else if (/\s/.test(ch) && depth === 0) {
      if (current) attrs.push(current);
      current = "";
    } else current += ch;
  }
  if (current) attrs.push(current);
  return attrs;
}

/**
 * The opening tag laid out the way the file's own code is: on one line when it is short, otherwise
 * one attribute per line with the `>` on its own line.
 *
 * @param {string} component - `Button` or `ButtonLink`.
 * @param {string[]} attrs - The attributes, `variant` first.
 * @param {string} indent - The indentation of the line the tag starts on.
 * @returns {string} The opening tag.
 */
function formatOpening(component: string, attrs: string[], indent: string): string {
  const oneLine = `<${component} ${attrs.join(" ")}>`;
  if (attrs.length <= 2 && oneLine.length + indent.length <= 100 && !oneLine.includes("\n")) return oneLine;
  return `<${component}\n${attrs.map((a) => `${indent}  ${a}`).join("\n")}\n${indent}>`;
}

let changes = 0;
const manual: string[] = [];

for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  if (rel.startsWith("components/cronica") || rel.startsWith("components/ui/")) continue;
  let source = readFileSync(file, "utf8");
  if (!/\bbtn\b/.test(source)) continue;
  let cursor = 0;
  let usesButton = false;
  let usesLink = false;

  for (;;) {
    const match = /<(button|Link)\b/g;
    match.lastIndex = cursor;
    const found = match.exec(source);
    if (!found) break;
    const start = found.index;
    const end = tagEnd(source, start);
    if (end < 0) break;
    cursor = end + 1;
    const tag = source.slice(start, end + 1);
    const literal = /\bclassName="([^"]*\bbtn\b[^"]*)"/.exec(tag);
    if (!literal) {
      if (/\bbtn\b/.test(tag)) manual.push(`${rel}: ${tag.slice(0, 90).replace(/\s+/g, " ")}`);
      continue;
    }
    const tokens = literal[1].split(/\s+/).filter(Boolean);
    const variant = variantOf(tokens);
    if (!variant) {
      manual.push(`${rel}: ${literal[1]}`);
      continue;
    }
    const kept = tokens.filter((t) => !REDUNDANT.has(t) && !t.startsWith("btn-"));
    const isLink = found[1] === "Link";
    const closing = isLink ? "</Link>" : "</button>";
    const closeIndex = source.indexOf(closing, end);
    if (closeIndex < 0) continue;

    const component = isLink ? "ButtonLink" : "Button";
    const attrText = tag
      .replace(/^<(button|Link)/, "")
      .replace(/>$/, "")
      .replace(literal[0], kept.length ? `className="${kept.join(" ")}"` : "");
    const attrs = splitAttributes(attrText).filter((a) => a !== 'type="button"');
    const lineStart = source.lastIndexOf("\n", start) + 1;
    const indent = /^[ \t]*/.exec(source.slice(lineStart, start))?.[0] ?? "";
    const rewritten = formatOpening(component, [`variant="${variant}"`, ...attrs], indent);
    source = source.slice(0, start) + rewritten + source.slice(end + 1, closeIndex) + `</${component}>` + source.slice(closeIndex + closing.length);
    cursor = start + rewritten.length;
    usesButton ||= !isLink;
    usesLink ||= isLink;
    changes += 1;
  }

  const imports = [
    usesButton && !source.includes('from "@/components/ui/Button"') ? 'import Button from "@/components/ui/Button";\n' : "",
    usesLink && !source.includes('from "@/components/ui/ButtonLink"') ? 'import ButtonLink from "@/components/ui/ButtonLink";\n' : "",
  ].join("");
  if (imports) {
    const all = [...source.matchAll(/^import [^;]*;\n/gm)];
    const last = all[all.length - 1];
    if (last) {
      source = source.slice(0, last.index + last[0].length) + imports + source.slice(last.index + last[0].length);
    } else {
      // No import yet: after a "use client" directive, or at the top.
      const directive = /^(["']use (?:client|server)["'];?\n\n?)/.exec(source);
      const at = directive ? directive[0].length : 0;
      source = source.slice(0, at) + imports + (directive ? "\n" : "") + source.slice(at);
    }
  }
  if (APPLY && (usesButton || usesLink)) writeFileSync(file, source);
}

console.log(`${APPLY ? "Rewrote" : "Would rewrite"} ${changes} buttons.`);
if (manual.length) console.log(`\nBy hand (${manual.length}):\n${manual.map((m) => `  ${m}`).join("\n")}`);

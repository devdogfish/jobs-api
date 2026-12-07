import { fromMarkdown } from "mdast-util-from-markdown";
import type { PhrasingContent, RootContent } from "mdast";
import { compileTemplate } from "./typst.js";

export const markdownResumeRenderer = "jobs-api-markdown-v2";
const maxMarkdownLength = 48_000;
const maxTrackingHeaderBytes = 6_000;

export class InvalidMarkdownResume extends Error {}

export function retainedTrackingHeader(keys: string[]) {
  return JSON.stringify(keys).replace(/[^\x00-\x7f]/g, character =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

function validLink(target: string, protocol?: string) {
  if (target.length > 2_048 || /[\s\u0000-\u001f\u007f]/.test(target)) return false;

  let url: URL;
  try { url = new URL(target); }
  catch { return false; }
  if (protocol && url.protocol !== protocol) return false;
  switch (url.protocol) {
    case "https:":
      return Boolean(url.hostname && !url.username && !url.password);
    case "mailto:":
      return /^[\w.+-]+@[\w.-]+$/.test(url.pathname) && !url.search && !url.hash;
    case "tel:":
      return /^\+?[0-9().-]+$/.test(url.pathname) && !url.search && !url.hash;
    default:
      return false;
  }
}

type RunStyle = { bold?: boolean; italic?: boolean; link?: string; icon?: boolean; small?: boolean };

// Links render as blue text on a pale pill (src/templates/resume.typ).
type Run = RunStyle & { text: string };
type Row = {
  runs: Run[];
  kind: "name" | "contact" | "section" | "subheading" | "paragraph" | "rule";
  indent?: number;
  bullet?: string;
  compact?: boolean;
  experienceStart?: "first" | "next";
  /** Line within an experience entry heading: 0 company, 1 title, 2 description. */
  entryLine?: number;
};

function makeRows(markdown: string, trackingLinks: Map<string, string>) {
  const retainedTracking = new Set<string>();
  const keysByReplacement = new Map<string, string[]>();
  for (const [key, replacement] of trackingLinks) {
    const keys = keysByReplacement.get(replacement);
    if (keys) keys.push(key);
    else keysByReplacement.set(replacement, [key]);
  }
  const tree = fromMarkdown(markdown);
  if (
    tree.children[0]?.type !== "heading" ||
    tree.children[0].depth !== 1 ||
    tree.children[1]?.type !== "paragraph"
  ) throw new InvalidMarkdownResume();

  function inline(nodes: PhrasingContent[], style: RunStyle = {}, depth = 0): Run[] {
    if (depth > 24) throw new InvalidMarkdownResume();

    return nodes.flatMap((node): Run[] => {
      switch (node.type) {
        case "text":
        case "inlineCode":
          return [{ ...style, text: node.value }];
        case "break":
          return [{ ...style, text: "\n" }];
        case "strong":
          return inline(node.children, { ...style, bold: true }, depth + 1);
        case "emphasis":
          return inline(node.children, { ...style, italic: true }, depth + 1);
        case "link": {
          if (node.url.startsWith("#")) return inline(node.children, style, depth + 1);
          if (!validLink(node.url)) throw new InvalidMarkdownResume();
          const replacement = trackingLinks.get(node.url);
          if (replacement) retainedTracking.add(node.url);
          for (const key of keysByReplacement.get(replacement ?? node.url) ?? []) {
            retainedTracking.add(key);
          }
          const linked = inline(node.children, { ...style, link: replacement ?? node.url }, depth + 1);
          return [...linked, { ...style, link: replacement ?? node.url, icon: true, text: "" }];
        }
        default:
          throw new InvalidMarkdownResume();
      }
    });
  }

  const rows: Row[] = [];
  function block(node: RootContent, indent = 0, bullet?: string) {
    if (indent > 180) throw new InvalidMarkdownResume();

    switch (node.type) {
      case "heading":
        rows.push({
          kind: node === tree.children[0] ? "name" : node.depth === 2 ? "section" : "subheading",
          runs: inline(node.children, { bold: true }),
          indent,
          bullet,
        });
        break;
      case "paragraph":
        rows.push({
          kind: node === tree.children[1] ? "contact" : "paragraph",
          runs: inline(node.children).filter(run => node !== tree.children[1] || !run.icon),
          indent,
          bullet,
        });
        break;
      case "list":
        node.children.forEach((item, index) => {
          const label = node.ordered ? `${(node.start ?? 1) + index}.` : "•";
          if (!item.children.length || item.children[0].type === "list") {
            rows.push({ kind: "paragraph", runs: [], bullet: label, indent });
          }
          item.children.forEach((child, childIndex) => {
            if (childIndex === 0 && child.type !== "list") block(child, indent, label);
            else block(child, indent + (node.ordered ? 28 : 20));
          });
        });
        break;
      case "blockquote":
        node.children.forEach(child => block(child, indent + 20));
        break;
      case "code":
        rows.push({ kind: "paragraph", runs: [{ text: node.value }], indent, bullet });
        break;
      case "thematicBreak":
        rows.push({ kind: "rule", runs: [], indent, bullet });
        break;
      default:
        throw new InvalidMarkdownResume();
    }
  }
  let inExperience = false;
  let hasExperienceEntry = false;
  let entryLine = -1;
  for (const node of tree.children) {
    if (node.type === "heading" && node.depth === 2) {
      inExperience = /\bexperience\b/i.test(inline(node.children).map(run => run.text).join(""));
      hasExperienceEntry = false;
    }
    const entry = inExperience && (
      (node.type === "paragraph" && node.children[0]?.type === "strong") ||
      (node.type === "heading" && node.depth === 3)
    );
    const firstRow = rows.length;
    block(node);
    if (entry) {
      rows[firstRow].experienceStart = hasExperienceEntry ? "next" : "first";
      rows[firstRow].entryLine = entryLine = 0;
      hasExperienceEntry = true;
    } else if (inExperience && node.type === "paragraph" && entryLine >= 0 && entryLine < 2) {
      rows[firstRow].entryLine = ++entryLine;
    } else {
      entryLine = -1;
    }
    if (hasExperienceEntry) {
      for (let index = firstRow; index < rows.length; index++) rows[index].compact = true;
    }
  }
  for (const row of rows) {
    if (row.entryLine === 0) row.runs = row.runs.map(run => run.link ? { ...run, small: true } : run);
  }
  return { rows, retainedTracking: [...retainedTracking] };
}

function parseRequest(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new InvalidMarkdownResume();
  const { markdown, trackingLinks } = input as Record<string, unknown>;
  if (
    typeof markdown !== "string" ||
    !markdown.trim() ||
    markdown.length > maxMarkdownLength ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]|\{\{|\}\}/.test(markdown)
  ) throw new InvalidMarkdownResume();

  if (trackingLinks === undefined) return makeRows(markdown, new Map());
  if (!trackingLinks || typeof trackingLinks !== "object" || Array.isArray(trackingLinks)) {
    throw new InvalidMarkdownResume();
  }
  const mappings = Object.entries(trackingLinks);
  if (
    mappings.length > 100 ||
    retainedTrackingHeader(Object.keys(trackingLinks)).length > maxTrackingHeaderBytes
  ) throw new InvalidMarkdownResume();

  const validated = new Map<string, string>();
  for (const [source, dest] of mappings) {
    if (!validLink(source, "https:") || typeof dest !== "string" || !validLink(dest, "https:")) {
      throw new InvalidMarkdownResume();
    }
    validated.set(source, dest);
  }
  return makeRows(markdown, validated);
}

export async function renderMarkdownResume(input: unknown) {
  const { rows, retainedTracking } = parseRequest(input);
  return { pdf: compileTemplate("resume", { rows }), retainedTracking };
}

import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FONTS_DIR, SRC_DIR } from "../config/paths.js";

// Literal paths, so the deployment bundler includes every template and font file.
const templates = {
  resume: join(SRC_DIR, "templates", "resume.typ"),
  "cover-letter": join(SRC_DIR, "templates", "cover-letter.typ"),
  "legacy-resume": join(SRC_DIR, "templates", "legacy-resume.typ"),
};
const fonts = [
  join(FONTS_DIR, "Cambria Regular.ttf"),
  join(FONTS_DIR, "Cambria Bold.ttf"),
  join(FONTS_DIR, "Cambria Italic.ttf"),
  join(FONTS_DIR, "Cambria BoldItalic.ttf"),
];
let compiler: NodeCompiler | undefined;

/**
 * Compiles one of src/templates/*.typ to PDF. Data goes in as JSON through sys.inputs,
 * so untrusted text is never part of Typst source. The compiler is reused between requests.
 */
export function compileTemplate(template: keyof typeof templates, data: Record<string, unknown>) {
  compiler ??= NodeCompiler.create({ fontArgs: [{ fontBlobs: fonts.map(path => readFileSync(path)) }] });
  const inputs = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, JSON.stringify(value)]));
  const result = compiler.compile({ mainFileContent: readFileSync(templates[template], "utf8"), inputs });
  const diagnostics = result.takeDiagnostics();
  if (!result.result) {
    const message = diagnostics ? compiler.fetchDiagnostics(diagnostics).map(d => d.message).join("; ") : "";
    throw new Error(`Typst compile failed: ${message}`);
  }
  return compiler.pdf(result.result, { creationTimestamp: 0 });
}

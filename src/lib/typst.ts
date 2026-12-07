import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
import { readFileSync } from "node:fs";

// new URL("literal", import.meta.url) so Vercel's file tracer bundles every template and font.
const templates = {
  resume: new URL("../templates/resume.typ", import.meta.url),
  "cover-letter": new URL("../templates/cover-letter.typ", import.meta.url),
  "legacy-resume": new URL("../templates/legacy-resume.typ", import.meta.url),
};
const fonts = [
  new URL("../fonts/Cambria Regular.ttf", import.meta.url),
  new URL("../fonts/Cambria Bold.ttf", import.meta.url),
  new URL("../fonts/Cambria Italic.ttf", import.meta.url),
  new URL("../fonts/Cambria BoldItalic.ttf", import.meta.url),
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

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { test } from "node:test";
import { InvalidMarkdownResume, renderMarkdownResume, retainedTrackingHeader } from "./markdownResume.js";

const source = "https://example.com/profile";
const tracked = "https://example.net/visit";
const markdown = `# Sample Candidate

City | [Profile](${source}) | [Email](mailto:sample@example.com)

## Summary

**Role** with *relevant* experience and a literal |.

## Experience

- Led the project.
  - Published the results.
`;

test("renders only the supplied résumé and rewrites exact link destinations", async () => {
  const { pdf, retainedTracking } = await renderMarkdownResume({
    markdown,
    trackingLinks: { [source]: tracked, [source + "/other"]: "https://example.net/other" },
  });

  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.match(pdf.toString("latin1"), /\/URI \(https:\/\/example\.net\/visit\)/);
  assert.match(pdf.toString("latin1"), /\/URI \(mailto:sample@example\.com\)/);
  assert.ok(!pdf.includes(source));
  assert.deepEqual(retainedTracking, [source]);
});

test("recognizes an already-tracked URL and serializes tracking keys as ASCII", async () => {
  const internationalSource = source + "/é";
  const result = await renderMarkdownResume({
    markdown: markdown.replace(source, tracked),
    trackingLinks: { [internationalSource]: tracked },
  });

  const header = retainedTrackingHeader(result.retainedTracking);
  assert.match(header, /^[\x20-\x7e]+$/);
  assert.deepEqual(JSON.parse(header), [internationalSource]);
});

test("rejects unsupported active content and invalid link destinations", async () => {
  for (const input of [
    { markdown: markdown.replace(source, "file:///etc/passwd") },
    { markdown: markdown + "\n![remote](https://example.com/image.png)\n" },
    { markdown, trackingLinks: { [source]: "http://example.net/visit" } },
  ]) {
    await assert.rejects(renderMarkdownResume(input), InvalidMarkdownResume);
  }
});

test("extracts text in reading order with clickable, tracked links", async (t) => {
  if (spawnSync("pdftotext", ["-v"]).error) return t.skip("pdftotext is not installed");
  const { pdf, retainedTracking } = await renderMarkdownResume({
    markdown: `${markdown}
**Example Co** | Remote

Engineer | 2024 - Present

_A small example company._

- Built the [example app](${source}) end to end.
`,
    trackingLinks: { [source]: tracked },
  });

  const text = execFileSync("pdftotext", ["-layout", "-", "-"], { input: new Uint8Array(pdf) }).toString();
  const order = ["Sample Candidate", "City | Profile | Email", "SUMMARY", "Role with relevant experience",
    "EXPERIENCE", "Led the project.", "Published the results.", "Example Co | Remote", "Engineer | 2024 - Present",
    "A small example company.", "Built the example app end to end."];
  const positions = order.map(line => text.replace(/[ ]+/g, " ").indexOf(line));
  assert.ok(positions.every(position => position >= 0), `missing text: ${order[positions.indexOf(-1)]}`);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "text out of reading order");

  const uris = new Set([...pdf.toString("latin1").matchAll(/\/URI \(([^)]*)\)/g)].map(match => match[1]));
  assert.deepEqual([...uris].sort(), [tracked, "mailto:sample@example.com"].sort());
  assert.equal(retainedTrackingHeader(retainedTracking), JSON.stringify([source]));
});

import { compileTemplate } from "./typst.js";

export interface CoverLetterData {
  name: string;
  contact: string;
  date: string;
  employer: string;
  role: string;
  location: string;
  sentences: [string, string, string, string];
}

/** Renders src/templates/cover-letter.typ. */
export async function generateCoverLetterPDFBuffer(letter: CoverLetterData): Promise<Buffer> {
  return compileTemplate("cover-letter", { letter });
}

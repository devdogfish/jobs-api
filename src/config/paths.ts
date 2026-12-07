import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const FONTS_DIR = join(SRC_DIR, "fonts");

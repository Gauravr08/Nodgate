import { createRequire } from "node:module";

// One source of truth: package.json sits one level above both src/ and dist/.
export const VERSION = (createRequire(import.meta.url)("../package.json") as { version: string }).version;
export const PACKAGE_NAME = "nodgate";

import { scanResult as scan } from "../src/scanner/injection.js";
export const scanResult = (result: unknown) => scan(result, true);

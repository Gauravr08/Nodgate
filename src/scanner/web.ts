import { webModel } from "./web-model.js";
import { evidence, sentences } from "./features.js";

const weights = new Map(webModel.weights);
export function webRequest(text: string): boolean {
  return sentences(text).some(row => evidence(row, weights) >= webModel.threshold);
}

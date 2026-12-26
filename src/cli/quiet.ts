// Imported first by the CLI entry. Node 22 prints an ExperimentalWarning the first
// time node:sqlite loads; it is noise in a client's MCP log, so that one warning is
// dropped and every other warning is left alone.
const emit = process.emitWarning.bind(process);
process.emitWarning = ((warning: string | Error, ...rest: unknown[]) => {
  const text = typeof warning === "string" ? warning : warning.message;
  if (text.includes("SQLite is an experimental feature")) return;
  (emit as (...a: unknown[]) => void)(warning, ...rest);
}) as typeof process.emitWarning;

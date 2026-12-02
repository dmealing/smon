// smon-owned helpers for the hand-written generators (notify-registry, probe-roster).
//
// Until 1.3.0 those generators passed their output through codegen-ts's `formatTs`
// (dprint). 1.3.0 removed it, so they now emit already-formatted text, and these two
// helpers reproduce the dprint layout the generated files had: an identifier key is left
// bare, and a string array stays on one line within 80 columns, otherwise one item per line.

const MAX_LINE = 80;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** An object-literal key: bare when it is an identifier, quoted otherwise. */
export function objectKey(key: string): string {
  return IDENTIFIER.test(key) ? key : JSON.stringify(key);
}

/** `<indent><name>: [...],` for a string array, wrapped one item per line past 80 columns. */
export function arrayProperty(indent: string, name: string, items: readonly string[]): string {
  const quoted = items.map((item) => JSON.stringify(item));
  const oneLine = `${indent}${name}: [${quoted.join(", ")}],`;
  if (oneLine.length <= MAX_LINE || quoted.length === 0) return oneLine;
  return [`${indent}${name}: [`, ...quoted.map((q) => `${indent}  ${q},`), `${indent}],`].join("\n");
}

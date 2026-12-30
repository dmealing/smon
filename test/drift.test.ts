// Drift-gate wiring smoke test: proves smon's `bun run verify` gate is wired and catches real
// drift on a throwaway copy of the repo (with node_modules symlinked; the real tree is untouched).
// MetaObjects proves `meta verify` generally; test/provider.test.ts unit-tests smon's provider hooks.

import { afterEach, describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = join(import.meta.dir, "..");
const EXCLUDE = new Set(["node_modules", ".git", "dist"]);

const created: string[] = [];
afterEach(() => {
  while (created.length > 0) {
    const dir = created.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempRepo(): string {
  const base = process.env.DEV_SCRATCH || tmpdir();
  const tmp = mkdtempSync(join(base, "smon-drift-"));
  created.push(tmp);
  cpSync(REPO, tmp, {
    recursive: true,
    filter: (src) => {
      if (src === REPO) return true;
      const top = src.slice(REPO.length + 1).split("/")[0]!;
      return !EXCLUDE.has(top);
    },
  });
  symlinkSync(join(REPO, "node_modules"), join(tmp, "node_modules"));
  return tmp;
}

function mutate(tmp: string, relPath: string, from: string, to: string): void {
  const path = join(tmp, relPath);
  const before = readFileSync(path, "utf8");
  expect(before).toContain(from);
  writeFileSync(path, before.replace(from, to));
}

describe("drift gate", () => {
  test(
    "renaming an AlertPayload field fails `bun run verify` with ERR_VAR_NOT_ON_PAYLOAD",
    () => {
      const tmp = makeTempRepo();
      mutate(tmp, "metaobjects/meta.monitor.json", '"name": "enrichedBody"', '"name": "enrichedBodyRenamed"');
      const proc = Bun.spawnSync([process.execPath, "run", "verify"], {
        cwd: tmp,
        stdout: "pipe",
        stderr: "pipe",
      });
      const output = `${proc.stdout.toString()}${proc.stderr.toString()}`;
      expect(proc.exitCode).not.toBe(0);
      expect(output).toContain("[AlertEmail] (email/html) ERR_VAR_NOT_ON_PAYLOAD: enrichedBody");
      expect(output).toContain("[AlertEmail] (email/text) ERR_VAR_NOT_ON_PAYLOAD: enrichedBody");
    },
    30_000,
  );
});

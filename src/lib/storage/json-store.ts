import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ResultStore } from "./store";

// Local-disk storage for development only. Vercel's production filesystem
// is read-only outside /tmp and not shared across invocations, so this
// implementation will not persist results once deployed - a hosted store
// swaps in behind the same ResultStore interface when we get there.
const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");

function keyToFilename(key: string): string {
  return Buffer.from(key, "utf-8").toString("base64url") + ".json";
}

function filenameToKey(filename: string): string {
  return Buffer.from(filename.replace(/\.json$/, ""), "base64url").toString("utf-8");
}

async function namespaceDir(namespace: string): Promise<string> {
  const dir = path.join(/* turbopackIgnore: true */ DATA_DIR, namespace);
  await mkdir(dir, { recursive: true });
  return dir;
}

export class JsonFileStore implements ResultStore {
  async get<T>(namespace: string, key: string): Promise<T | null> {
    const dir = await namespaceDir(namespace);
    const filePath = path.join(dir, keyToFilename(key));
    try {
      const raw = await readFile(filePath, "utf-8");
      return JSON.parse(raw) as T;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async set<T>(namespace: string, key: string, value: T): Promise<void> {
    const dir = await namespaceDir(namespace);
    const filePath = path.join(dir, keyToFilename(key));
    await writeFile(filePath, JSON.stringify(value, null, 2), "utf-8");
  }

  async delete(namespace: string, key: string): Promise<void> {
    const dir = await namespaceDir(namespace);
    const filePath = path.join(dir, keyToFilename(key));
    try {
      await unlink(filePath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
  }

  async list<T>(namespace: string): Promise<{ key: string; value: T }[]> {
    const dir = await namespaceDir(namespace);
    const files = await readdir(dir);
    const entries: { key: string; value: T }[] = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const raw = await readFile(path.join(/* turbopackIgnore: true */ dir, file), "utf-8");
      entries.push({ key: filenameToKey(file), value: JSON.parse(raw) as T });
    }
    return entries;
  }
}

export const resultStore: ResultStore = new JsonFileStore();

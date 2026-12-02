import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const botDir = process.env.MAKEFUN_BOT_DIR ?? here;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(here, "out");

const postPattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+)\/status\/(\d+)(?:[?#].*)?$|^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/i\/web\/status\/(\d+)(?:[?#].*)?$/;

function fail(message: string): never {
  process.stderr.write(`error: ${message}\n`);
  process.exit(1);
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch {
  fail("POSTS.json is not valid JSON");
}

if (typeof parsed !== "object" || parsed === null || !Array.isArray((parsed as { posts?: unknown }).posts)) {
  fail('POSTS.json must be an object of the form {"posts": [...]}');
}

const posts = (parsed as { posts: unknown[] }).posts;
if (posts.length < 1 || posts.length > 4) {
  fail(`expected 1 to 4 posts, found ${posts.length}`);
}

const ids: string[] = [];
let handle: string | null = null;
for (const entry of posts) {
  if (typeof entry !== "string") {
    fail("every post must be a URL string");
  }
  const match = postPattern.exec(entry);
  if (match === null) {
    fail(`not an X post address: ${entry}`);
  }
  const entryHandle = match[1] ?? null;
  if (entryHandle !== null) {
    if (handle === null) {
      handle = entryHandle;
    } else if (handle !== entryHandle) {
      fail(`posts must all come from one X account, found ${handle} and ${entryHandle}`);
    }
  }
  ids.push(match[2] ?? match[3]);
}

const seen = new Set<string>();
for (const id of ids) {
  if (seen.has(id)) {
    fail(`post ${id} is listed twice`);
  }
  seen.add(id);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "posts.json"),
  JSON.stringify({ posts }, null, 2) + "\n",
  "utf8",
);

const lines = [
  "Boost X — Dec 2, 2026",
  `account: ${handle ?? "unknown"}`,
  `posts: ${ids.length}`,
  ...ids.map((id) => `post ${id}`),
];
writeFileSync(join(outDir, "report.txt"), lines.join("\n") + "\n", "utf8");
console.log(`wrote ${ids.length} post(s) to ${outDir}`);

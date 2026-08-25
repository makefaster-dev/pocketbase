#!/usr/bin/env node
// Generates max-quality Brotli (.br) siblings for the compressible dist assets
// so that the server can serve them directly instead of compressing at runtime.
import { readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const DIST = new URL("../dist", import.meta.url).pathname;

const COMPRESSIBLE = new Set([".js", ".css", ".svg", ".html", ".json", ".txt", ".map"]);

// skipping tiny files where the encoding overhead outweighs the savings
const MIN_SIZE = 1024;

function* walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
            yield* walk(path);
        } else {
            yield path;
        }
    }
}

let count = 0;
let before = 0;
let after = 0;

for (const path of walk(DIST)) {
    if (path.endsWith(".br")) {
        // remove stale compressed siblings from previous builds
        try {
            statSync(path.slice(0, -3));
        } catch {
            unlinkSync(path);
        }
        continue;
    }

    if (!COMPRESSIBLE.has(extname(path))) {
        continue;
    }

    const source = readFileSync(path);
    if (source.length < MIN_SIZE) {
        continue;
    }

    const compressed = brotliCompressSync(source, {
        params: {
            [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
            [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
        },
    });

    writeFileSync(path + ".br", compressed);
    count++;
    before += source.length;
    after += compressed.length;
}

console.log(`precompress: ${count} files, ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB (brotli)`);

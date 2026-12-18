import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { test } from "node:test";
import express from "express";
import {
  createOcrRouter,
  MAX_DIMENSION,
  readImageDimensions,
  type OcrExecFileFn,
  type OcrLogger,
} from "./ocr";

function makePngBuffer(width: number, height: number): Buffer {
  const buf = Buffer.alloc(24);
  // PNG signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  // IHDR chunk length (13) + type "IHDR"
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeJpegBuffer(
  width: number,
  height: number,
  sofMarker = 0xc0,
): Buffer {
  // SOI + APP0 (length 16) + SOF (length 11) + EOI
  const app0 = Buffer.alloc(2 + 16);
  app0[0] = 0xff;
  app0[1] = 0xe0;
  app0.writeUInt16BE(16, 2);

  const sof = Buffer.alloc(2 + 11);
  sof[0] = 0xff;
  sof[1] = sofMarker;
  sof.writeUInt16BE(11, 2);
  sof[4] = 8; // precision
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);

  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    app0,
    sof,
    Buffer.from([0xff, 0xd9]),
  ]);
}

const SAMPLE_TSV = [
  "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext",
  "5\t1\t1\t1\t1\t1\t0\t0\t50\t20\t92\tOd:",
  "5\t1\t1\t1\t1\t2\t60\t0\t80\t20\t90\tkontakt@inpost.pl",
  "5\t1\t1\t2\t1\t1\t0\t30\t70\t20\t88\tTemat:",
  "5\t1\t1\t2\t1\t2\t80\t30\t80\t20\t90\tPaczka",
].join("\n");

async function withOcrServer(
  options: { execFile: OcrExecFileFn; logger: OcrLogger },
  run: (origin: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use("/api", createOcrRouter(options));
  const server: Server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not open a TCP port");
  }
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    await run(origin);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test("readImageDimensions parses PNG and JPEG headers and rejects corrupt buffers", () => {
  assert.deepEqual(readImageDimensions(makePngBuffer(1200, 800), "png"), {
    width: 1200,
    height: 800,
  });
  assert.deepEqual(readImageDimensions(makeJpegBuffer(640, 480, 0xc0), "jpg"), {
    width: 640,
    height: 480,
  });
  assert.deepEqual(readImageDimensions(makeJpegBuffer(1920, 1080, 0xc2), "jpg"), {
    width: 1920,
    height: 1080,
  });
  assert.equal(readImageDimensions(Buffer.from([0x89, 0x50, 0x4e, 0x47]), "png"), null);
  assert.equal(readImageDimensions(makePngBuffer(0, 100), "png"), null);
  assert.equal(readImageDimensions(Buffer.from([0xff, 0xd8, 0xff, 0xd9]), "jpg"), null);
});

test("POST /api/ocr preprocesses with magick (including dark-mode inversion) and runs tesseract", async () => {
  const calls: Array<{ file: string; args: readonly string[] }> = [];
  const logs: Array<{ level: string; obj: Record<string, unknown>; msg: string }> = [];

  const execFile: OcrExecFileFn = async (file, args) => {
    calls.push({ file, args });
    if (file === "magick" && args[0] === "identify") {
      return { stdout: "800 600 0.18\n", stderr: "" };
    }
    if (file === "magick") {
      return { stdout: "", stderr: "" };
    }
    if (file === "tesseract") {
      return { stdout: SAMPLE_TSV, stderr: "" };
    }
    throw new Error(`Unexpected binary: ${file}`);
  };

  const logger: OcrLogger = {
    warn: (obj, msg) => logs.push({ level: "warn", obj, msg }),
    error: (obj, msg) => logs.push({ level: "error", obj, msg }),
  };

  await withOcrServer({ execFile, logger }, async (origin) => {
    const res = await fetch(`${origin}/api/ocr`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: makePngBuffer(800, 600),
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      text: string;
      confidence: number;
      engine: string;
      darkModeInverted: boolean;
    };
    assert.equal(body.engine, "server-tesseract-preprocessed");
    assert.equal(body.darkModeInverted, true);
    assert.equal(body.confidence, 90);
    assert.match(body.text, /kontakt@inpost\.pl/);

    assert.equal(calls.length, 3);
    assert.equal(calls[0].file, "magick");
    assert.equal(calls[1].file, "magick");
    assert.ok(calls[1].args.includes("-negate"));
    assert.ok(calls[1].args.includes("200%"));
    assert.equal(calls[2].file, "tesseract");
    assert.ok(calls[2].args[0].endsWith("processed.png"));
    assert.equal(logs.length, 0);
  });
});

test("POST /api/ocr falls back to direct tesseract when magick is missing (ENOENT)", async () => {
  const calls: Array<{ file: string; args: readonly string[] }> = [];
  const logs: Array<{ level: string; obj: Record<string, unknown>; msg: string }> = [];

  const execFile: OcrExecFileFn = async (file, args) => {
    calls.push({ file, args });
    if (file === "magick") {
      const err = new Error("spawn magick ENOENT") as NodeJS.ErrnoException;
      err.code = "ENOENT";
      throw err;
    }
    if (file === "tesseract") {
      return { stdout: SAMPLE_TSV, stderr: "" };
    }
    throw new Error(`Unexpected binary: ${file}`);
  };

  const logger: OcrLogger = {
    warn: (obj, msg) => logs.push({ level: "warn", obj, msg }),
    error: (obj, msg) => logs.push({ level: "error", obj, msg }),
  };

  await withOcrServer({ execFile, logger }, async (origin) => {
    const res = await fetch(`${origin}/api/ocr`, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: makeJpegBuffer(1280, 720),
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      text: string;
      confidence: number;
      engine: string;
      darkModeInverted: boolean;
    };
    assert.equal(body.engine, "server-tesseract-direct");
    assert.equal(body.darkModeInverted, false);
    assert.match(body.text, /kontakt@inpost\.pl/);

    assert.equal(calls.length, 2);
    assert.equal(calls[0].file, "magick");
    assert.equal(calls[1].file, "tesseract");
    assert.ok(calls[1].args[0].endsWith("input.jpg"));

    assert.equal(logs.length, 1);
    assert.equal(logs[0].level, "warn");
    assert.deepEqual(logs[0].obj, {
      stage: "magick_identify",
      code: "ENOENT",
      fallback: "direct_tesseract",
    });
  });
});

test("POST /api/ocr rejects oversized dimensions from binary buffer before spawning external tools", async () => {
  let spawned = false;
  const execFile: OcrExecFileFn = async () => {
    spawned = true;
    return { stdout: "", stderr: "" };
  };
  const logger: OcrLogger = {
    warn: () => {},
    error: () => {},
  };

  await withOcrServer({ execFile, logger }, async (origin) => {
    const res = await fetch(`${origin}/api/ocr`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: makePngBuffer(MAX_DIMENSION + 1, 600),
    });

    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.equal(body.error, "invalid_image");
    assert.equal(spawned, false);
  });
});

test("POST /api/ocr logs privacy-safe metadata and returns 503/504 when tesseract fails or times out", async () => {
  const logs: Array<{ level: string; obj: Record<string, unknown>; msg: string }> = [];
  let mode: "fail" | "timeout" = "fail";

  const execFile: OcrExecFileFn = async (file) => {
    if (file === "magick") {
      const err = new Error("spawn magick ENOENT") as NodeJS.ErrnoException;
      err.code = "ENOENT";
      throw err;
    }
    if (mode === "timeout") {
      const err = new Error("Command timed out") as NodeJS.ErrnoException & {
        killed?: boolean;
      };
      err.killed = true;
      throw err;
    }
    const err = new Error("spawn tesseract ENOENT") as NodeJS.ErrnoException;
    err.code = "ENOENT";
    throw err;
  };

  const logger: OcrLogger = {
    warn: (obj, msg) => logs.push({ level: "warn", obj, msg }),
    error: (obj, msg) => logs.push({ level: "error", obj, msg }),
  };

  await withOcrServer({ execFile, logger }, async (origin) => {
    const failRes = await fetch(`${origin}/api/ocr`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: makePngBuffer(800, 600),
    });
    assert.equal(failRes.status, 503);
    assert.deepEqual(await failRes.json(), { error: "ocr_unavailable" });

    mode = "timeout";
    const timeoutRes = await fetch(`${origin}/api/ocr`, {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: makePngBuffer(800, 600),
    });
    assert.equal(timeoutRes.status, 504);
    assert.deepEqual(await timeoutRes.json(), { error: "ocr_timeout" });

    const errorLogs = logs.filter((entry) => entry.level === "error");
    assert.equal(errorLogs.length, 2);
    assert.deepEqual(errorLogs[0].obj, {
      stage: "tesseract",
      code: "ENOENT",
      timedOut: false,
    });
    assert.deepEqual(errorLogs[1].obj, {
      stage: "tesseract",
      code: "ETIMEDOUT",
      timedOut: true,
    });
  });
});

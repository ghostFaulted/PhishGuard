import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import express, { Router, type IRouter, type Response } from "express";

const execFileAsync = promisify(execFile);
const router: IRouter = Router();

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DIMENSION = 8000;
const OCR_TIMEOUT_MS = 25_000;

let ocrInFlight = 0;
const MAX_CONCURRENT_OCR = 2;

function setPrivateHeaders(res: Response): void {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

function sendOcrError(res: Response, status: number, error: string): void {
  setPrivateHeaders(res);
  res.status(status).json({ error });
}

function detectImageType(buf: Buffer): "png" | "jpg" | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  if (
    buf.length >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return "jpg";
  }
  return null;
}

function parseTsvOutput(tsv: string): { text: string; confidence: number } {
  const lines = tsv.split(/\r?\n/);
  const blocks = new Map<string, Map<string, string[]>>();
  let confSum = 0;
  let confCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split("\t");
    if (cols.length < 12) continue;
    const level = cols[0];
    if (level !== "5") continue; // word level
    const blockNum = cols[2];
    const parNum = cols[3];
    const lineNum = cols[4];
    const conf = Number(cols[10]);
    const word = cols.slice(11).join("\t").trim();
    if (!word) continue;

    if (Number.isFinite(conf) && conf >= 0) {
      confSum += conf;
      confCount += 1;
    }

    const parKey = `${blockNum}:${parNum}`;
    const lineKey = `${lineNum}`;
    let parMap = blocks.get(parKey);
    if (!parMap) {
      parMap = new Map<string, string[]>();
      blocks.set(parKey, parMap);
    }
    let words = parMap.get(lineKey);
    if (!words) {
      words = [];
      parMap.set(lineKey, words);
    }
    words.push(word);
  }

  const paragraphs: string[] = [];
  for (const parMap of blocks.values()) {
    const parLines: string[] = [];
    for (const words of parMap.values()) {
      parLines.push(words.join(" "));
    }
    if (parLines.length) {
      paragraphs.push(parLines.join("\n"));
    }
  }

  const text = paragraphs.join("\n\n").trim();
  const confidence = confCount > 0 ? Math.round((confSum / confCount) * 10) / 10 : 0;
  return { text, confidence };
}

router.post(
  "/ocr",
  express.raw({
    type: ["image/png", "image/jpeg"],
    limit: MAX_IMAGE_BYTES,
  }),
  async (req, res): Promise<void> => {
    setPrivateHeaders(res);

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      sendOcrError(res, 400, "invalid_image");
      return;
    }

    if (req.body.length > MAX_IMAGE_BYTES) {
      sendOcrError(res, 413, "input_too_large");
      return;
    }

    const ext = detectImageType(req.body);
    if (!ext) {
      sendOcrError(res, 400, "invalid_image");
      return;
    }

    if (ocrInFlight >= MAX_CONCURRENT_OCR) {
      sendOcrError(res, 503, "overloaded");
      return;
    }

    ocrInFlight += 1;
    let tempDir: string | null = null;

    try {
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "phishguard-ocr-"));
      const inputPath = path.join(tempDir, `input.${ext}`);
      const processedPath = path.join(tempDir, "processed.png");
      await fs.writeFile(inputPath, req.body);

      // Inspect dimensions & mean luminance to detect dark-mode screenshots
      const { stdout: metaOut } = await execFileAsync(
        "magick",
        ["identify", "-format", "%w %h %[fx:mean]", `${inputPath}[0]`],
        { timeout: 10_000 },
      );
      const [rawW, rawH, rawMean] = metaOut.trim().split(/\s+/);
      const width = Number(rawW);
      const height = Number(rawH);
      const mean = Number(rawMean);

      if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0 ||
        width > MAX_DIMENSION ||
        height > MAX_DIMENSION
      ) {
        sendOcrError(res, 400, "invalid_image");
        return;
      }

      const darkModeInverted = Number.isFinite(mean) && mean < 0.45;
      const magickArgs: string[] = [
        `${inputPath}[0]`,
        "-auto-orient",
        "-colorspace",
        "Gray",
      ];
      if (darkModeInverted) {
        magickArgs.push("-negate");
      }
      if (width < 1600) {
        magickArgs.push("-filter", "Lanczos", "-resize", "200%");
      }
      magickArgs.push(
        "-normalize",
        "-sharpen",
        "0x1.0",
        "-bordercolor",
        "white",
        "-border",
        "14x14",
        processedPath,
      );

      await execFileAsync("magick", magickArgs, { timeout: 15_000 });

      const { stdout: tsvOut } = await execFileAsync(
        "tesseract",
        [processedPath, "stdout", "-l", "pol+eng", "--oem", "1", "--psm", "6", "tsv"],
        { timeout: OCR_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 },
      );

      const { text, confidence } = parseTsvOutput(tsvOut);
      res.json({
        text,
        confidence,
        engine: "server-tesseract-preprocessed",
        darkModeInverted,
      });
    } catch (error) {
      const timedOut =
        typeof error === "object" &&
        error !== null &&
        "killed" in error &&
        error.killed === true;
      sendOcrError(
        res,
        timedOut ? 504 : 503,
        timedOut ? "ocr_timeout" : "ocr_unavailable",
      );
    } finally {
      ocrInFlight = Math.max(0, ocrInFlight - 1);
      if (tempDir) {
        await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  },
);

export default router;

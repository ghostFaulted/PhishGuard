import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import express, { Router, type IRouter, type Response } from "express";
import { logger } from "../lib/logger";

const execFileAsync = promisify(execFile);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DIMENSION = 8000;
const OCR_TIMEOUT_MS = 25_000;
const MAX_CONCURRENT_OCR = 2;

export type OcrExecFileFn = (
  file: string,
  args: readonly string[],
  options?: { timeout?: number; maxBuffer?: number },
) => Promise<{ stdout: string; stderr: string }>;

export interface OcrLogger {
  warn: (obj: Record<string, unknown>, msg: string) => void;
  error: (obj: Record<string, unknown>, msg: string) => void;
}

export interface CreateOcrRouterOptions {
  execFile?: OcrExecFileFn;
  logger?: OcrLogger;
}

function setPrivateHeaders(res: Response): void {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

function sendOcrError(res: Response, status: number, error: string): void {
  setPrivateHeaders(res);
  res.status(status).json({ error });
}

export function detectImageType(buf: Buffer): "png" | "jpg" | null {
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

export function readImageDimensions(
  buf: Buffer,
  ext: "png" | "jpg",
): { width: number; height: number } | null {
  if (ext === "png") {
    if (
      buf.length < 24 ||
      buf[12] !== 0x49 ||
      buf[13] !== 0x48 ||
      buf[14] !== 0x44 ||
      buf[15] !== 0x52
    ) {
      return null;
    }
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width <= 0 || height <= 0) return null;
    return { width, height };
  }

  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) return null;
    while (offset < buf.length && buf[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buf.length) return null;

    const marker = buf[offset];
    offset += 1;

    // Standalone markers without a length field
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      continue;
    }
    // End of image or start of entropy-coded scan before SOF
    if (marker === 0xd9 || marker === 0xda) {
      return null;
    }

    if (offset + 2 > buf.length) return null;
    const segmentLength = buf.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buf.length) {
      return null;
    }

    const isSofMarker =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (isSofMarker) {
      if (segmentLength < 7) return null;
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      if (width <= 0 || height <= 0) return null;
      return { width, height };
    }

    offset += segmentLength;
  }

  return null;
}

function isTimedOutError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "killed" in error &&
    error.killed === true
  );
}

function extractErrorCode(error: unknown): string {
  if (isTimedOutError(error)) return "ETIMEDOUT";
  if (typeof error === "object" && error !== null) {
    if (
      "code" in error &&
      (typeof error.code === "string" || typeof error.code === "number")
    ) {
      return String(error.code);
    }
    if ("signal" in error && typeof error.signal === "string") {
      return error.signal;
    }
  }
  return "UNKNOWN";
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

export function createOcrRouter(options: CreateOcrRouterOptions = {}): IRouter {
  const router: IRouter = Router();
  const execFileFn: OcrExecFileFn =
    options.execFile ??
    ((file, args, execOptions) =>
      execFileAsync(file, [...args], { encoding: "utf8", ...execOptions }));
  const log: OcrLogger = options.logger ?? logger;
  let ocrInFlight = 0;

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

      const dims = readImageDimensions(req.body, ext);
      if (
        !dims ||
        dims.width <= 0 ||
        dims.height <= 0 ||
        dims.width > MAX_DIMENSION ||
        dims.height > MAX_DIMENSION
      ) {
        sendOcrError(res, 400, "invalid_image");
        return;
      }

      if (ocrInFlight >= MAX_CONCURRENT_OCR) {
        sendOcrError(res, 503, "overloaded");
        return;
      }

      ocrInFlight += 1;
      let tempDir: string | null = null;
      let stage = "setup";

      try {
        tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "phishguard-ocr-"));
        const inputPath = path.join(tempDir, `input.${ext}`);
        const processedPath = path.join(tempDir, "processed.png");
        await fs.writeFile(inputPath, req.body);

        let ocrInputPath = inputPath;
        let engine: "server-tesseract-preprocessed" | "server-tesseract-direct" =
          "server-tesseract-direct";
        let darkModeInverted = false;

        try {
          // Inspect dimensions & mean luminance to detect dark-mode screenshots
          stage = "magick_identify";
          const { stdout: metaOut } = await execFileFn(
            "magick",
            ["identify", "-format", "%w %h %[fx:mean]", `${inputPath}[0]`],
            { timeout: 10_000 },
          );
          const [rawW, rawH, rawMean] = metaOut.trim().split(/\s+/);
          const magickWidth = Number(rawW);
          const magickHeight = Number(rawH);
          const mean = Number(rawMean);

          const effectiveWidth =
            Number.isFinite(magickWidth) && magickWidth > 0
              ? magickWidth
              : dims.width;
          const effectiveHeight =
            Number.isFinite(magickHeight) && magickHeight > 0
              ? magickHeight
              : dims.height;

          if (
            effectiveWidth > MAX_DIMENSION ||
            effectiveHeight > MAX_DIMENSION
          ) {
            sendOcrError(res, 400, "invalid_image");
            return;
          }

          const shouldInvert = Number.isFinite(mean) && mean < 0.45;
          const magickArgs: string[] = [
            `${inputPath}[0]`,
            "-auto-orient",
            "-colorspace",
            "Gray",
          ];
          if (shouldInvert) {
            magickArgs.push("-negate");
          }
          if (effectiveWidth < 1600) {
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

          stage = "magick_preprocess";
          await execFileFn("magick", magickArgs, { timeout: 15_000 });
          ocrInputPath = processedPath;
          engine = "server-tesseract-preprocessed";
          darkModeInverted = shouldInvert;
        } catch (magickError) {
          log.warn(
            {
              stage,
              code: extractErrorCode(magickError),
              fallback: "direct_tesseract",
            },
            "OCR preprocessing unavailable; falling back to direct tesseract",
          );
          ocrInputPath = inputPath;
          engine = "server-tesseract-direct";
          darkModeInverted = false;
        }

        stage = "tesseract";
        const { stdout: tsvOut } = await execFileFn(
          "tesseract",
          [
            ocrInputPath,
            "stdout",
            "-l",
            "pol+eng",
            "--oem",
            "1",
            "--psm",
            "6",
            "tsv",
          ],
          { timeout: OCR_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 },
        );

        const { text, confidence } = parseTsvOutput(tsvOut);
        res.json({
          text,
          confidence,
          engine,
          darkModeInverted,
        });
      } catch (error) {
        const timedOut = isTimedOutError(error);
        log.error(
          {
            stage,
            code: extractErrorCode(error),
            timedOut,
          },
          "Server OCR request failed",
        );
        sendOcrError(
          res,
          timedOut ? 504 : 503,
          timedOut ? "ocr_timeout" : "ocr_unavailable",
        );
      } finally {
        ocrInFlight = Math.max(0, ocrInFlight - 1);
        if (tempDir) {
          await fs
            .rm(tempDir, { recursive: true, force: true })
            .catch(() => {});
        }
      }
    },
  );

  return router;
}

export default createOcrRouter();

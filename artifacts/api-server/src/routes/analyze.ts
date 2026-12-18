import { Router, type IRouter, type Response } from "express";
import {
  AnalyzeMessageBody,
  AnalyzeMessageResponse,
  type AnalysisError,
} from "@workspace/api-zod";
import {
  classifyMessage,
  MESSAGE_MODEL_ID,
  MESSAGE_MODEL_REVISION,
} from "../lib/message-classifier";

const router: IRouter = Router();
const MAX_MESSAGE_BYTES = 48 * 1024;
const ANALYSIS_TIMEOUT_MS = 45_000;

let analysisInFlight = false;

function setPrivateResponseHeaders(res: {
  setHeader: (name: string, value: string) => unknown;
}): void {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

function sendError(
  res: Response,
  status: number,
  error: AnalysisError["error"],
): void {
  setPrivateResponseHeaders(res);
  res.status(status).json({ error });
}

router.post("/analyze", async (req, res): Promise<void> => {
  setPrivateResponseHeaders(res);

  const rawBody: unknown = req.body;
  if (
    typeof rawBody === "object" &&
    rawBody !== null &&
    !Array.isArray(rawBody)
  ) {
    const input = rawBody as Record<string, unknown>;
    if (
      (typeof input.subject === "string" && input.subject.length > 2000) ||
      (typeof input.body === "string" && input.body.length > 20000)
    ) {
      sendError(res, 413, "input_too_large");
      return;
    }
    if (Object.keys(input).some((key) => key !== "subject" && key !== "body")) {
      sendError(res, 400, "invalid_request");
      return;
    }
  }

  const parsed = AnalyzeMessageBody.safeParse(rawBody);
  if (!parsed.success) {
    sendError(res, 400, "invalid_request");
    return;
  }

  const { subject, body } = parsed.data;
  if (!subject.trim() && !body.trim()) {
    sendError(res, 400, "invalid_request");
    return;
  }
  if (Buffer.byteLength(`${subject}\n\n${body}`, "utf8") > MAX_MESSAGE_BYTES) {
    sendError(res, 413, "input_too_large");
    return;
  }
  if (analysisInFlight) {
    sendError(res, 503, "overloaded");
    return;
  }

  analysisInFlight = true;
  const operation = classifyMessage(subject, body);
  const releaseSlot = (): void => {
    analysisInFlight = false;
  };
  void operation.then(releaseSlot, releaseSlot);

  let timeout: NodeJS.Timeout | undefined;
  const timeoutSentinel = Symbol("analysis_timeout");
  try {
    const result = await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(timeoutSentinel),
          ANALYSIS_TIMEOUT_MS,
        );
      }),
    ]);
    res.json(
      AnalyzeMessageResponse.parse({
        modelId: MESSAGE_MODEL_ID,
        modelRevision: MESSAGE_MODEL_REVISION,
        ...result,
      }),
    );
  } catch (error) {
    if (error === timeoutSentinel) {
      sendError(res, 504, "analysis_timeout");
      return;
    }
    sendError(res, 503, "model_unavailable");
  } finally {
    if (timeout) clearTimeout(timeout);
  }
});

export default router;

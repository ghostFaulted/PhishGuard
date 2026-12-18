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
  type MessageClassification,
} from "../lib/message-classifier";

const MAX_MESSAGE_BYTES = 48 * 1024;
const DEFAULT_ANALYSIS_TIMEOUT_MS = 45_000;
const DEFAULT_MAX_QUEUED_ANALYSES = 4;

type ClassifyFn = (
  subject: string,
  body: string,
) => Promise<MessageClassification>;

export interface AnalyzeRouterOptions {
  classify?: ClassifyFn;
  maxQueueSize?: number;
  timeoutMs?: number;
}

interface QueuedAnalysis {
  subject: string;
  body: string;
  cancelled: boolean;
  start: (operation: Promise<MessageClassification>) => void;
}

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
  if (res.writableEnded || res.headersSent) return;
  setPrivateResponseHeaders(res);
  res.status(status).json({ error });
}

export function createAnalyzeRouter(
  options: AnalyzeRouterOptions = {},
): IRouter {
  const router: IRouter = Router();
  const classify = options.classify ?? classifyMessage;
  const maxQueueSize = options.maxQueueSize ?? DEFAULT_MAX_QUEUED_ANALYSES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_ANALYSIS_TIMEOUT_MS;

  let analysisInFlight = false;
  const queue: QueuedAnalysis[] = [];

  const startOperation = (
    subject: string,
    body: string,
  ): Promise<MessageClassification> => {
    analysisInFlight = true;
    let operation: Promise<MessageClassification>;
    try {
      operation = Promise.resolve(classify(subject, body));
    } catch (error) {
      operation = Promise.reject(error);
    }

    const releaseSlot = (): void => {
      analysisInFlight = false;
      drainQueue();
    };
    void operation.then(releaseSlot, releaseSlot);
    return operation;
  };

  const drainQueue = (): void => {
    if (analysisInFlight) return;
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next || next.cancelled) continue;
      const operation = startOperation(next.subject, next.body);
      next.start(operation);
      return;
    }
  };

  const removeFromQueue = (entry: QueuedAnalysis): void => {
    entry.cancelled = true;
    const index = queue.indexOf(entry);
    if (index !== -1) {
      queue.splice(index, 1);
    }
  };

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
      if (
        Object.keys(input).some((key) => key !== "subject" && key !== "body")
      ) {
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
    if (
      Buffer.byteLength(`${subject}\n\n${body}`, "utf8") > MAX_MESSAGE_BYTES
    ) {
      sendError(res, 413, "input_too_large");
      return;
    }

    if (analysisInFlight && queue.length >= maxQueueSize) {
      sendError(res, 503, "overloaded");
      return;
    }

    const timeoutSentinel = Symbol("analysis_timeout");
    const disconnectedSentinel = Symbol("client_disconnected");

    let timeout: NodeJS.Timeout | undefined;
    let queuedEntry: QueuedAnalysis | undefined;
    let rejectDisconnect: ((reason: unknown) => void) | undefined;

    const disconnectPromise = new Promise<never>((_resolve, reject) => {
      rejectDisconnect = reject;
    });
    // Prevent unhandled rejection if disconnect fires after race settles
    disconnectPromise.catch(() => {});

    const onResponseClose = (): void => {
      if (res.writableEnded) return;
      if (queuedEntry) {
        removeFromQueue(queuedEntry);
      }
      rejectDisconnect?.(disconnectedSentinel);
    };
    res.on("close", onResponseClose);

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        if (queuedEntry) {
          removeFromQueue(queuedEntry);
        }
        reject(timeoutSentinel);
      }, timeoutMs);
    });
    timeoutPromise.catch(() => {});

    let operationPromise: Promise<MessageClassification>;
    if (!analysisInFlight) {
      operationPromise = startOperation(subject, body);
    } else {
      operationPromise = new Promise<MessageClassification>(
        (resolve, reject) => {
          queuedEntry = {
            subject,
            body,
            cancelled: false,
            start: (operation) => {
              queuedEntry = undefined;
              operation.then(resolve, reject);
            },
          };
          queue.push(queuedEntry);
        },
      );
      operationPromise.catch(() => {});
    }

    try {
      const result = await Promise.race([
        operationPromise,
        timeoutPromise,
        disconnectPromise,
      ]);

      if (res.writableEnded || res.headersSent) {
        return;
      }

      res.json(
        AnalyzeMessageResponse.parse({
          modelId: MESSAGE_MODEL_ID,
          modelRevision: MESSAGE_MODEL_REVISION,
          ...result,
        }),
      );
    } catch (error) {
      if (error === disconnectedSentinel) {
        return;
      }
      if (error === timeoutSentinel) {
        sendError(res, 504, "analysis_timeout");
        return;
      }
      sendError(res, 503, "model_unavailable");
    } finally {
      if (timeout) clearTimeout(timeout);
      res.off("close", onResponseClose);
    }
  });

  return router;
}

const router: IRouter = createAnalyzeRouter();

export default router;

import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { test } from "node:test";
import express from "express";
import { createAnalyzeRouter } from "./analyze";
import type { MessageClassification } from "../lib/message-classifier";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeClassification(fraud: number): MessageClassification {
  const spam = 0.05;
  const legitimate = Math.max(0, Number((1 - fraud - spam).toFixed(4)));
  return {
    scores: { fraud, spam, legitimate },
    inputTokens: 24,
    evaluatedTokens: 24,
    truncated: false,
  };
}

async function startTestServer(
  options: Parameters<typeof createAnalyzeRouter>[0],
): Promise<{ origin: string; close: () => Promise<void> }> {
  const app = express();
  app.use(express.json());
  app.use("/api", createAnalyzeRouter(options));

  const server: Server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not open a TCP port");
  }

  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}

async function waitForCondition(
  predicate: () => boolean,
  timeoutMs = 1500,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for condition");
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

test("queues concurrent requests in FIFO order without returning overloaded", async () => {
  const started: string[] = [];
  const deferreds = new Map<string, Deferred<MessageClassification>>();

  const server = await startTestServer({
    maxQueueSize: 3,
    classify: async (subject) => {
      started.push(subject);
      const deferred = createDeferred<MessageClassification>();
      deferreds.set(subject, deferred);
      return deferred.promise;
    },
  });

  try {
    const req1 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "first", body: "body 1" }),
    });
    await waitForCondition(() => started.includes("first"));

    const req2 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "second", body: "body 2" }),
    });
    // Small delay so req2 reaches the server before req3
    await new Promise((resolve) => setTimeout(resolve, 25));

    const req3 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "third", body: "body 3" }),
    });
    await new Promise((resolve) => setTimeout(resolve, 25));

    // Only the first request should be actively inferring while others wait
    assert.deepEqual(started, ["first"]);

    deferreds.get("first")!.resolve(makeClassification(0.9));
    await waitForCondition(() => started.includes("second"));
    assert.deepEqual(started, ["first", "second"]);

    deferreds.get("second")!.resolve(makeClassification(0.4));
    await waitForCondition(() => started.includes("third"));
    assert.deepEqual(started, ["first", "second", "third"]);

    deferreds.get("third")!.resolve(makeClassification(0.1));

    const [res1, res2, res3] = await Promise.all([req1, req2, req3]);
    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    assert.equal(res3.status, 200);

    const [data1, data2, data3] = (await Promise.all([
      res1.json(),
      res2.json(),
      res3.json(),
    ])) as Array<{ scores: { fraud: number } }>;

    assert.equal(data1.scores.fraud, 0.9);
    assert.equal(data2.scores.fraud, 0.4);
    assert.equal(data3.scores.fraud, 0.1);
  } finally {
    await server.close();
  }
});

test("returns 503 overloaded only when the bounded queue is full", async () => {
  const started: string[] = [];
  const deferreds = new Map<string, Deferred<MessageClassification>>();

  const server = await startTestServer({
    maxQueueSize: 1,
    classify: async (subject) => {
      started.push(subject);
      const deferred = createDeferred<MessageClassification>();
      deferreds.set(subject, deferred);
      return deferred.promise;
    },
  });

  try {
    // 1 active
    const req1 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "active", body: "body" }),
    });
    await waitForCondition(() => started.includes("active"));

    // 1 queued (fills maxQueueSize=1)
    const req2 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "queued", body: "body" }),
    });
    await new Promise((resolve) => setTimeout(resolve, 25));

    // 3rd request overflows queue -> immediate 503 overloaded
    const res3 = await fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "overflow", body: "body" }),
    });
    assert.equal(res3.status, 503);
    assert.deepEqual(await res3.json(), { error: "overloaded" });

    deferreds.get("active")!.resolve(makeClassification(0.8));
    await waitForCondition(() => started.includes("queued"));
    deferreds.get("queued")!.resolve(makeClassification(0.2));

    const [res1, res2] = await Promise.all([req1, req2]);
    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    assert.deepEqual(started, ["active", "queued"]);
  } finally {
    await server.close();
  }
});

test("drops queued entry when client disconnects before its turn", async () => {
  const started: string[] = [];
  const deferreds = new Map<string, Deferred<MessageClassification>>();

  const server = await startTestServer({
    maxQueueSize: 2,
    classify: async (subject) => {
      started.push(subject);
      const deferred = createDeferred<MessageClassification>();
      deferreds.set(subject, deferred);
      return deferred.promise;
    },
  });

  try {
    const req1 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "first", body: "body 1" }),
    });
    await waitForCondition(() => started.includes("first"));

    const abortController = new AbortController();
    const req2 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "cancelled-in-queue", body: "body 2" }),
      signal: abortController.signal,
    }).catch((err: unknown) => err);
    await new Promise((resolve) => setTimeout(resolve, 25));

    const req3 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "third", body: "body 3" }),
    });
    await new Promise((resolve) => setTimeout(resolve, 25));

    // Disconnect req2 while req1 is still running
    abortController.abort();
    await req2;
    await new Promise((resolve) => setTimeout(resolve, 35));

    // Finish req1 -> should skip cancelled-in-queue and run third immediately
    deferreds.get("first")!.resolve(makeClassification(0.7));
    await waitForCondition(() => started.includes("third"));
    deferreds.get("third")!.resolve(makeClassification(0.15));

    const [res1, res3] = await Promise.all([req1, req3]);
    assert.equal(res1.status, 200);
    assert.equal(res3.status, 200);
    assert.deepEqual(started, ["first", "third"]);
  } finally {
    await server.close();
  }
});

test("times out queued requests cleanly and recovers after model errors", async () => {
  const started: string[] = [];
  const deferreds = new Map<string, Deferred<MessageClassification>>();

  const server = await startTestServer({
    maxQueueSize: 2,
    timeoutMs: 80,
    classify: async (subject) => {
      started.push(subject);
      const deferred = createDeferred<MessageClassification>();
      deferreds.set(subject, deferred);
      return deferred.promise;
    },
  });

  try {
    const req1 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "slow", body: "body" }),
    });
    await waitForCondition(() => started.includes("slow"));

    const req2 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "queued-timeout", body: "body" }),
    });

    const [res1, res2] = await Promise.all([req1, req2]);
    assert.equal(res1.status, 504);
    assert.deepEqual(await res1.json(), { error: "analysis_timeout" });
    assert.equal(res2.status, 504);
    assert.deepEqual(await res2.json(), { error: "analysis_timeout" });

    // Resolve slow op with error so slot is released
    deferreds.get("slow")!.reject(new Error("boom"));
    await new Promise((resolve) => setTimeout(resolve, 25));

    // Next request should succeed cleanly and queued-timeout should never have run
    const req3 = fetch(`${server.origin}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: "after-recovery", body: "body" }),
    });
    await waitForCondition(() => started.includes("after-recovery"));
    deferreds.get("after-recovery")!.resolve(makeClassification(0.25));

    const res3 = await req3;
    assert.equal(res3.status, 200);
    assert.deepEqual(started, ["slow", "after-recovery"]);
  } finally {
    await server.close();
  }
});

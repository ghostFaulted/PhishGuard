import { pool, seedSimulationScenarios } from "@workspace/db";
import app from "./app";
import { logger } from "./lib/logger";
import { preloadClassifier } from "./lib/message-classifier";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function startServer(): Promise<void> {
  try {
    const result = await seedSimulationScenarios();
    logger.info(
      {
        insertedCount: result.insertedCount,
        existingCount: result.existingCount,
        totalCount: result.totalCount,
      },
      "Simulation scenarios seed check complete",
    );
  } catch (err) {
    logger.error({ err }, "Failed to seed simulation scenarios during startup");
    await pool.end().catch(() => {});
    process.exit(1);
  }

  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    logger.info({ port }, "Server listening");

    void preloadClassifier()
      .then(() => {
        logger.info("AI message classifier preloaded");
      })
      .catch((preloadErr: unknown) => {
        logger.warn(
          { err: preloadErr },
          "Background AI classifier preload failed; will retry on first request",
        );
      });
  });
}

void startServer();

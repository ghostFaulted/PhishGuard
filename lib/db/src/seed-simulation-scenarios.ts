import { db, seedSimulationScenarios } from "./index";

async function runCliSeed(): Promise<void> {
  try {
    const result = await seedSimulationScenarios();
    process.stdout.write(
      `Seed complete: ${result.insertedCount} inserted, ${result.existingCount} already existed (${result.totalCount} total in seed dataset).\n`,
    );
  } catch (error) {
    process.stderr.write(
      "Scenario seed failed; check the database connection and schema.\n",
    );
    if (error instanceof Error) {
      process.stderr.write(`${error.message}\n`);
    }
    process.exitCode = 1;
  } finally {
    await db.$client.end();
  }
}

void runCliSeed();

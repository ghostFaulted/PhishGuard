import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  scenarioContentSchema,
  type ScenarioContent,
} from "./schema/simulation-scenarios";
import { simulationSeedScenarios } from "./simulation-scenarios-seed";

export const SIMULATION_CSV_COLUMNS = [
  "senderName",
  "senderEmail",
  "senderExplanation",
  "recipient",
  "subject",
  "body",
  "receivedAt",
  "links",
  "attachments",
  "verdict",
  "clues",
  "tips",
  "category",
  "difficulty",
  "active",
] as const satisfies readonly (keyof ScenarioContent)[];

function quoteCsvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function formatSimulationScenariosCsv(
  scenarios: readonly ScenarioContent[] = simulationSeedScenarios,
): string {
  const validated = scenarios.map((scenario) => scenarioContentSchema.parse(scenario));
  const lines = [
    SIMULATION_CSV_COLUMNS.join(","),
    ...validated.map((scenario) =>
      SIMULATION_CSV_COLUMNS.map((column) => {
        const value = scenario[column];
        return quoteCsvCell(
          typeof value === "object" ? JSON.stringify(value) : String(value),
        );
      }).join(","),
    ),
  ];

  return `${lines.join("\r\n")}\r\n`;
}

export interface ExportSimulationScenariosCsvResult {
  outputPath: string;
  rowCount: number;
}

export async function exportSimulationScenariosCsv(
  outputPath?: string,
): Promise<ExportSimulationScenariosCsvResult> {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const targetPath = path.resolve(
    outputPath ?? path.resolve(currentDir, "../../../exports/simulation-scenarios-production.csv"),
  );
  const csvContent = formatSimulationScenariosCsv(simulationSeedScenarios);

  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, csvContent, "utf8");

  return {
    outputPath: targetPath,
    rowCount: simulationSeedScenarios.length,
  };
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  void exportSimulationScenariosCsv(process.argv[2])
    .then(({ outputPath, rowCount }) => {
      process.stdout.write(
        `Exported ${rowCount} simulation scenarios to ${outputPath}\n`,
      );
    })
    .catch((error: unknown) => {
      process.stderr.write("Failed to export simulation scenarios CSV.\n");
      if (error instanceof Error) {
        process.stderr.write(`${error.message}\n`);
      }
      process.exitCode = 1;
    });
}

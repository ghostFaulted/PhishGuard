import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import simulationAdminRouter from "./routes/simulation-admin";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
const trustedProxyCidrs = process.env.TRUSTED_PROXY_CIDRS
  ?.split(",")
  .map((value) => value.trim())
  .filter(Boolean);
app.set(
  "trust proxy",
  trustedProxyCidrs && trustedProxyCidrs.length > 0 ? trustedProxyCidrs : false,
);
// Admin routes parse their own bounded request bodies; import routes opt into 5 MB only after auth.
app.use("/api/admin", simulationAdminRouter);
app.use(express.json({ limit: "64kb" }));

app.use("/api", router);

app.use(
  (
    error: unknown,
    req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (res.headersSent) return;

    const errorStatus =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : typeof error === "object" &&
            error !== null &&
            "statusCode" in error &&
            typeof error.statusCode === "number"
          ? error.statusCode
          : 400;
    const errorType =
      typeof error === "object" &&
      error !== null &&
      "type" in error &&
      typeof error.type === "string"
        ? error.type
        : "";
    const tooLarge = errorStatus === 413 || errorType === "entity.too.large";
    res
      .set("Cache-Control", "no-store, max-age=0")
      .set("Pragma", "no-cache")
      .set("Expires", "0")
      .status(tooLarge ? 413 : 400)
      .json({ error: tooLarge ? "input_too_large" : "invalid_request" });
  },
);

export default app;

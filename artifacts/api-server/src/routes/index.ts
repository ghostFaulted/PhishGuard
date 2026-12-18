import { Router, type IRouter } from "express";
import healthRouter from "./health";
import analyzeRouter from "./analyze";
import ocrRouter from "./ocr";
import simulationRouter from "./simulation";

const router: IRouter = Router();

router.use(healthRouter);
router.use(analyzeRouter);
router.use(ocrRouter);
router.use(simulationRouter);

export default router;

import { Router, type IRouter } from "express";
import healthRouter from "./health";
import analyzeRouter from "./analyze";
import ocrRouter from "./ocr";

const router: IRouter = Router();

router.use(healthRouter);
router.use(analyzeRouter);
router.use(ocrRouter);

export default router;

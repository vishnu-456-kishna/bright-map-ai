import { Router, type IRouter } from "express";
import healthRouter from "./health";
import profileRouter from "./profile";
import invoicesRouter from "./invoices";
import creditsRouter from "./credits";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(profileRouter);
router.use(invoicesRouter);
router.use(creditsRouter);
router.use(dashboardRouter);

export default router;

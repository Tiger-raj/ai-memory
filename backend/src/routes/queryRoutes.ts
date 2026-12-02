import { limitQueries } from "../middleware/rateLimit";
import { Router } from "express";
import { handleQuery } from "../controllers/queryController";
import { userMiddleware } from "../middleware/authMiddleware";

const router = Router();

// Query route
router.post("/", userMiddleware, limitQueries, handleQuery);

export default router;

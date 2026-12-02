import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Collection } from "../models/Collection";
import { Content } from "../models/Content";
import { User } from "../models/User";
import { userMiddleware } from "../middleware/authMiddleware";

const router = Router();
const id = z.string().regex(/^[0-9a-f]{24}$/);
const selection = z.object({
  name: z.string().trim().min(1).max(100),
  itemIds: z.array(id).min(1).max(500).transform(ids => [...new Set(ids)]),
});

router.get("/public/:token", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const collection = await Collection.findOne({ token: req.params.token }).lean();
  if (!collection) { res.sendStatus(404); return; }
  const content = await Content.find({ userId: collection.userId, _id: { $in: collection.itemIds } })
    .select("title type link description").lean();
  const owner = await User.findById(collection.userId).select("username").lean();
  res.json({ name: collection.name, username: owner?.username, content });
});

router.use(userMiddleware);
router.get("/", async (req, res) => {
  res.json(await Collection.find({ userId: req.userId }).sort({ name: 1 }).select("name itemIds token"));
});
router.param("id", (req, res, next, value) => {
  if (!id.safeParse(value).success) { res.sendStatus(404); return; }
  next();
});
router.put("/:id/link", async (req, res) => {
  const owner = { _id: req.params.id, userId: req.userId };
  if (typeof req.body?.enabled !== "boolean") { res.sendStatus(400); return; }
  if (req.body.enabled) {
    await Collection.updateOne({ ...owner, token: { $exists: false } }, { $set: { token: randomBytes(24).toString("hex") } });
  } else {
    await Collection.updateOne(owner, { $unset: { token: 1 } });
  }
  const current = await Collection.findOne(owner);
  if (!current) { res.sendStatus(404); return; }
  res.json(current);
});
router.route("/").post(save);
router.route("/:id").put(save);

import type { Request, Response } from "express";
async function save(req: Request, res: Response) {
  const parsed = selection.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Choose a name and 1–500 items." }); return; }
  const { itemIds } = parsed.data;
  const count = await Content.countDocuments({ userId: req.userId, _id: { $in: itemIds } });
  if (count !== itemIds.length) { res.status(400).json({ error: "Some selected items are unavailable." }); return; }
  const saved = req.params.id
    ? await Collection.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, parsed.data, { new: true })
    : await Collection.create({ ...parsed.data, userId: req.userId });
  if (!saved) { res.sendStatus(404); return; }
  res.status(req.params.id ? 200 : 201).json(saved);
}
export default router;

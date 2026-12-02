import { createHash } from "node:crypto";
import { Request, RequestHandler } from "express";
import { model, Schema } from "mongoose";

const windowMs = 60_000;
const Bucket = model("RateLimitBucket", new Schema({
  _id: String,
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}));

function limit(scope: string, maximum: number, identify: (req: Request) => string): RequestHandler {
  return async (req, res, next) => {
    const now = Date.now();
    const window = Math.floor(now / windowMs);
    const expiresAt = new Date((window + 1) * windowMs);
    const key = createHash("sha256").update(identify(req)).digest("hex");
    try {
      const bucket = await Bucket.findOneAndUpdate(
        { _id: scope + ":" + window + ":" + key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
        { upsert: true, new: true }
      );
      if (bucket.count > maximum) {
        res.set("Retry-After", String(Math.ceil((expiresAt.getTime() - now) / 1000)));
        res.status(429).json({ error: "Too many requests", message: "Please try again in a minute." });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const limitSignin = limit("signin", 10, req =>
  typeof req.body?.username === "string" ? req.body.username.toLowerCase() : ""
);
export const limitQueries = limit("query", 10, req => req.userId!);

import { model, Schema } from "mongoose";

export const Collection = model("ShareCollection", new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true },
  itemIds: [{ type: Schema.Types.ObjectId, required: true }],
  token: { type: String, unique: true, sparse: true },
}, { timestamps: true }));

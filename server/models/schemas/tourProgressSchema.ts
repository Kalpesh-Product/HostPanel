import { Schema } from "mongoose";

export const tourProgressSchema = new Schema(
  {
    version: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ["completed", "skipped"], required: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

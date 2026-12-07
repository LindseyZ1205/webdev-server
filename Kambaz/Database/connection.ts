import mongoose from "mongoose";
import { seedDatabase } from "./index";
import { assertDemoDatabase } from "../demo";
export async function connectDatabase(uri = process.env.DATABASE_CONNECTION_STRING) {
  if (!uri?.trim()) throw new Error("Set DATABASE_CONNECTION_STRING to a local MongoDB or Atlas connection string before starting A6.");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  assertDemoDatabase(mongoose.connection.name);
  await seedDatabase();
}
export async function disconnectDatabase() { await mongoose.disconnect(); }

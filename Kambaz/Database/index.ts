import courseSeed from "./courses.json";
import moduleSeed from "./modules.json";
import assignmentSeed from "./assignments.json";
import enrollmentSeed from "./enrollments.json";
import userSeed from "./users.json";
import type { Assignment, User } from "../types";
import mongoose from "mongoose";
import { hashPassword } from "../passwords";
import { database } from "./models";

export const assignmentDefaults: Assignment = {
  _id: "", course: "", title: "", details: "", description: "", points: 100,
  due: "", availableFrom: "", availableUntil: "", group: "ASSIGNMENTS",
  gradeDisplay: "Percentage", submissionType: "Online", entryOptions: ["website-url"],
  assignTo: "Everyone", notes: "",
};

const seedUsers: User[] = [...userSeed as User[], {
  _id: "admin", username: "admin", password: "admin123", firstName: "Demo", lastName: "Administrator",
  email: "admin@example.com", role: "ADMIN", dob: "",
}, {
  _id: "teaching_assistant", username: "teaching_assistant", password: "ta123", firstName: "Demo", lastName: "Assistant",
  email: "ta@example.com", role: "TA", dob: "",
}];

export default function createDatabase() { return database; }

export async function seedDatabase() {
  if (!mongoose.connection.db) throw new Error("MongoDB is not connected");
  await Promise.all(Object.values(database).map((model) => model.init()));
  // Support the chapter's original JSON imports without overwriting changed credentials.
  for (const seed of seedUsers) {
    if (await database.users.exists({ username: seed.username, password: seed.password })) {
      await database.users.updateOne({ username: seed.username, password: seed.password }, { $set: { password: await hashPassword(seed.password) } });
    }
  }
  const metadata = mongoose.connection.db.collection<{ _id: string; completedAt: Date }>("seed_metadata");
  if (await metadata.findOne({ _id: "chapter6-v1" })) return;
  // Only empty collections receive samples; deleted examples stay deleted after a restart.
  if (await database.users.countDocuments() === 0) {
    await database.users.insertMany(await Promise.all(seedUsers.map(async (user) => ({ ...user, password: await hashPassword(user.password) }))));
  }
  if (await database.courses.countDocuments() === 0) await database.courses.insertMany(courseSeed.map((course) => ({
    ...course, description: course.subtitle, number: course.name.split(" ")[0], startDate: "",
  })));
  if (await database.modules.countDocuments() === 0) await database.modules.insertMany(moduleSeed.map((module) => ({ ...module, name: module.title })));
  if (await database.assignments.countDocuments() === 0) await database.assignments.insertMany(assignmentSeed.map((assignment) => ({ ...assignmentDefaults, ...assignment })));
  if (await database.enrollments.countDocuments() === 0) await database.enrollments.insertMany(enrollmentSeed);
  await metadata.updateOne({ _id: "chapter6-v1" }, { $setOnInsert: { completedAt: new Date() } }, { upsert: true });
}

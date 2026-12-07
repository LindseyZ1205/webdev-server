import mongoose, { Schema, type Model } from "mongoose";
import { randomUUID } from "node:crypto";
import type { Assignment, Course, CourseModule, Database, Enrollment, User } from "../types";
const id = { type: String, default: () => randomUUID() };
const options = { versionKey: false, bufferCommands: false } as const;
const field = { type: String, default: "" };
const userSchema = new Schema<User>({
  _id: id, username: { type: String, required: true, unique: true, trim: true },
  password: { type: String, required: true }, firstName: field, lastName: field,
  email: field, dob: field,
  role: { type: String, enum: ["STUDENT", "TA", "FACULTY", "ADMIN"], default: "STUDENT" },
}, options);
const courseSchema = new Schema<Course>({
  _id: id, name: { type: String, required: true }, subtitle: field,
  description: field, image: field, number: field, startDate: field,
}, options);
const moduleSchema = new Schema<CourseModule>({
  _id: id, course: { type: String, required: true, index: true },
  title: { type: String, required: true }, name: { type: String, required: true },
  lessons: [{ _id: String, title: String, items: [String] }],
}, options);
const assignmentSchema = new Schema<Assignment>({
  _id: id, course: { type: String, required: true, index: true },
  title: { type: String, required: true }, details: field, description: field,
  points: { type: Number, default: 100, min: 0 }, due: field,
  availableFrom: field, availableUntil: field, group: field, gradeDisplay: field,
  submissionType: field, entryOptions: [String], assignTo: field, notes: field,
}, options);
const enrollmentSchema = new Schema<Enrollment>({
  _id: id, user: { type: String, required: true, index: true },
  course: { type: String, required: true, index: true },
}, options);
enrollmentSchema.index({ user: 1, course: 1 }, { unique: true });
function model<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}
export const database: Database = {
  users: model("User", userSchema), courses: model("Course", courseSchema),
  modules: model("Module", moduleSchema), assignments: model("Assignment", assignmentSchema),
  enrollments: model("Enrollment", enrollmentSchema),
};

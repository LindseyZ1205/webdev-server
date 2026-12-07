import { randomUUID } from "node:crypto";
import type { Database } from "../types";
export default function EnrollmentsDao(db: Database) {
  return {
    enrollUserInCourse: (user: string, course: string) => db.enrollments.findOneAndUpdate(
      { user, course }, { $setOnInsert: { _id: randomUUID(), user, course } },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: false },
    ).lean(),
    unenrollUserFromCourse: (user: string, course: string) => db.enrollments.deleteOne({ user, course }),
  };
}

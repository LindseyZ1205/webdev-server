import type { Course, Database } from "../types";
export default function CoursesDao(db: Database) {
  return {
    findAllCourses: () => db.courses.find().lean(),
    createCourse: async (input: Omit<Course, "_id">) => (await db.courses.create(input)).toObject(),
    updateCourse: (id: string, patch: Partial<Course>) => {
      const { _id: _ignored, ...safe } = patch;
      return db.courses.findByIdAndUpdate(id, { $set: safe }, { returnDocument: "after", runValidators: true }).lean();
    },
    deleteCourse: async (id: string) => {
      await db.courses.deleteOne({ _id: id });
      await Promise.all([db.enrollments.deleteMany({ course: id }), db.modules.deleteMany({ course: id }), db.assignments.deleteMany({ course: id })]);
    },
  };
}

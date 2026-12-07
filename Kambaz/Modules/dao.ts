import type { CourseModule, Database } from "../types";
export default function ModulesDao(db: Database) {
  return {
    findModulesForCourse: (course: string) => db.modules.find({ course }).lean(),
    createModule: async (input: Omit<CourseModule, "_id">) => (await db.modules.create(input)).toObject(),
    updateModule: (id: string, patch: Partial<CourseModule>) => {
      const { _id: _ignoredId, course: _ignoredCourse, ...safe } = patch;
      return db.modules.findByIdAndUpdate(id, { $set: safe }, { returnDocument: "after", runValidators: true }).lean();
    },
    deleteModule: (id: string) => db.modules.deleteOne({ _id: id }),
  };
}

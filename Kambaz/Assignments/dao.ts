import type { Assignment, Database } from "../types";
export default function AssignmentsDao(db: Database) {
  return {
    findAssignmentsForCourse: (course: string) => db.assignments.find({ course }).lean(),
    createAssignment: async (input: Omit<Assignment, "_id">) => {
      const { _id: _ignored, ...safe } = input as Assignment;
      return (await db.assignments.create(safe)).toObject();
    },
    updateAssignment: (id: string, patch: Partial<Assignment>) => {
      const { _id: _ignoredId, course: _ignoredCourse, ...safe } = patch;
      return db.assignments.findByIdAndUpdate(id, { $set: safe }, { returnDocument: "after", runValidators: true }).lean();
    },
    deleteAssignment: (id: string) => db.assignments.deleteOne({ _id: id }),
  };
}

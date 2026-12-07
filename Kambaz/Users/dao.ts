import type { Database, Role, User } from "../types";
import { hashPassword, matchesPassword } from "../passwords";
export default function UsersDao(db: Database) {
  return {
    findAllUsers: (role?: Role, name?: string) => {
      const escaped = name?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return db.users.find({ ...(role ? { role } : {}), ...(escaped ? { $or: [{ firstName: { $regex: escaped, $options: "i" } }, { lastName: { $regex: escaped, $options: "i" } }] } : {}) }).lean();
    },
    findUserById: (id: string) => db.users.findById(id).lean(),
    findUserByUsername: (username: string) => db.users.findOne({ username }).lean(),
    findUserByCredentials: async (username: string, password: string) => {
      const user = await db.users.findOne({ username }).lean();
      return user && await matchesPassword(password, user.password) ? user : null;
    },
    createUser: async (input: Omit<User, "_id">) => (await db.users.create({ ...input, password: await hashPassword(input.password) })).toObject(),
    updateUser: async (id: string, patch: Partial<User>) => {
      const { _id: _ignored, ...safe } = patch;
      if (safe.password) safe.password = await hashPassword(safe.password);
      return db.users.findByIdAndUpdate(id, { $set: safe }, { returnDocument: "after", runValidators: true }).lean();
    },
    deleteUser: async (id: string) => {
      await db.users.deleteOne({ _id: id });
      await db.enrollments.deleteMany({ user: id });
    },
  };
}

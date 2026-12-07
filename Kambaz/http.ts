import type { RequestHandler, Request } from "express";
import type { Database, User, PublicUser } from "./types";
import { isPublicDemo } from "./demo";

declare module "express-session" {
  interface SessionData { userId: string }
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function text(value: unknown, label: string, required = false): string {
  if (typeof value !== "string" || (required && !value.trim())) {
    throw new HttpError(400, `${label} must be ${required ? "a nonempty" : "a"} string`);
  }
  return value;
}
export function param(req: Request, name: string): string {
  return text(req.params[name], name, true);
}
export function body(req: Request): Record<string, unknown> {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw new HttpError(400, "A JSON object is required");
  }
  return req.body;
}
export function publicUser(user: User): PublicUser {
  const { password: _password, ...safe } = user;
  return safe;
}
export async function sessionUser(req: Request, db: Database): Promise<User | null> {
  return req.session.userId ? db.users.findById(req.session.userId).lean() : null;
}
export async function currentUser(req: Request, db: Database): Promise<User> {
  const user = await sessionUser(req, db);
  if (!user) throw new HttpError(401, "Please sign in first");
  return user;
}
// The isolated public classroom mode intentionally opens textbook CRUD; protected mode keeps staff checks.
export function requireFaculty(db: Database): RequestHandler {
  return async (req, _res, next) => {
    if (isPublicDemo(req)) { next(); return; }
    const user = await currentUser(req, db);
    if (user.role !== "FACULTY" && user.role !== "ADMIN") throw new HttpError(403, "Faculty access is required");
    next();
  };
}
export async function requestedUserId(req: Request, db: Database): Promise<string> {
  const requested = param(req, "userId");
  const actor = isPublicDemo(req) && requested !== "current" ? await sessionUser(req, db) : await currentUser(req, db);
  const id = requested === "current" ? actor!._id : requested;
  if (!isPublicDemo(req) && actor!._id !== id && !["FACULTY", "ADMIN"].includes(actor!.role)) throw new HttpError(403, "You can only access your own user record");
  if (!await db.users.exists({ _id: id })) throw new HttpError(404, "User not found");
  return id;
}
export async function requireCourse(db: Database, id: string) {
  const course = await db.courses.findById(id).lean();
  if (!course) throw new HttpError(404, "Course not found");
  return course;
}

import type { Express } from "express";
import type { Database } from "../types";
import { currentUser, param, publicUser, requestedUserId, requireCourse, sessionUser } from "../http";
import EnrollmentsDao from "./dao";
import { isPublicDemo } from "../demo";
export default function EnrollmentRoutes(app: Express, db: Database) {
  const dao = EnrollmentsDao(db);
  app.get("/api/enrollments", async (req, res) => {
    const actor = isPublicDemo(req) ? await sessionUser(req, db) : await currentUser(req, db);
    res.json(await db.enrollments.find(isPublicDemo(req) || (actor && ["FACULTY", "ADMIN"].includes(actor.role)) ? {} : { user: actor!._id }).lean());
  });
  app.get("/api/users/:userId/courses", async (req, res) => {
    const id = await requestedUserId(req, db);
    const memberships = await db.enrollments.find({ user: id }).lean();
    res.json(await db.courses.find({ _id: { $in: memberships.map((item) => item.course) } }).lean());
  });
  app.post("/api/users/:userId/courses/:courseId", async (req, res) => {
    const userId = await requestedUserId(req, db), courseId = param(req, "courseId");
    await requireCourse(db, courseId); res.json(await dao.enrollUserInCourse(userId, courseId));
  });
  app.delete("/api/users/:userId/courses/:courseId", async (req, res) => {
    const userId = await requestedUserId(req, db), courseId = param(req, "courseId");
    await requireCourse(db, courseId); await dao.unenrollUserFromCourse(userId, courseId); res.sendStatus(200);
  });
  app.get("/api/courses/:courseId/users", async (req, res) => {
    if (!isPublicDemo(req)) await currentUser(req, db);
    const courseId = param(req, "courseId"); await requireCourse(db, courseId);
    const memberships = await db.enrollments.find({ course: courseId }).lean();
    res.json((await db.users.find({ _id: { $in: memberships.map((item) => item.user) } }).lean()).map(publicUser));
  });
}

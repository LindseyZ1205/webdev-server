import type { Express, Request, Response } from "express";
import type { Course, Database } from "../types";
import { body, currentUser, param, requireCourse, requireFaculty, sessionUser, text } from "../http";
import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import { isPublicDemo } from "../demo";
export default function CourseRoutes(app: Express, db: Database) {
  const dao = CoursesDao(db), enrollments = EnrollmentsDao(db);
  const readCourse = (req: Request, creating = false) => {
    const input = body(req), patch: Partial<Course> = {};
    for (const field of ["name", "subtitle", "description", "image", "number", "startDate"] as const) {
      if (input[field] !== undefined) patch[field] = text(input[field], field, field === "name");
    }
    if (creating) patch.name = text(input.name, "Name", true).trim();
    return patch;
  };
  const createCourse = (requireActor: boolean) => async (req: Request, res: Response) => {
    const user = isPublicDemo(req) && !requireActor ? await sessionUser(req, db) : await currentUser(req, db);
    const course = await dao.createCourse({ name: "", subtitle: "", description: "", image: "/images/reactjs.svg", number: "", startDate: "", ...readCourse(req, true) });
    if (user) await enrollments.enrollUserInCourse(user._id, course._id);
    res.status(201).json(course);
  };
  app.get("/api/courses", async (_req, res) => { res.json(await dao.findAllCourses()); });
  app.get("/api/courses/:courseId", async (req, res) => { res.json(await requireCourse(db, param(req, "courseId"))); });
  app.post("/api/users/current/courses", requireFaculty(db), createCourse(true));
  app.post("/api/courses", requireFaculty(db), createCourse(false));
  app.put("/api/courses/:courseId", requireFaculty(db), async (req, res) => {
    const id = param(req, "courseId"); await requireCourse(db, id); res.json(await dao.updateCourse(id, readCourse(req)));
  });
  app.delete("/api/courses/:courseId", requireFaculty(db), async (req, res) => {
    const id = param(req, "courseId"); await requireCourse(db, id); await dao.deleteCourse(id); res.sendStatus(200);
  });
}

import type { Express } from "express";
import type { Database } from "../types";
import { body, HttpError, param, requireCourse, requireFaculty, text } from "../http";
import ModulesDao from "./dao";
export default function ModuleRoutes(app: Express, db: Database) {
  const dao = ModulesDao(db);
  const find = async (id: string) => {
    const module = await db.modules.findById(id).lean();
    if (!module) throw new HttpError(404, "Module not found"); return module;
  };
  app.get("/api/courses/:courseId/modules", async (req, res) => {
    const id = param(req, "courseId"); await requireCourse(db, id); res.json(await dao.findModulesForCourse(id));
  });
  app.post("/api/courses/:courseId/modules", requireFaculty(db), async (req, res) => {
    const course = param(req, "courseId"); await requireCourse(db, course);
    const input = body(req), title = text(input.title ?? input.name, "Module name", true).trim();
    res.status(201).json(await dao.createModule({ course, title, name: title, lessons: [] }));
  });
  app.put("/api/modules/:moduleId", requireFaculty(db), async (req, res) => {
    const id = param(req, "moduleId"); await find(id);
    const input = body(req), title = text(input.title ?? input.name, "Module name", true).trim();
    res.json(await dao.updateModule(id, { title, name: title }));
  });
  app.delete("/api/modules/:moduleId", requireFaculty(db), async (req, res) => {
    const id = param(req, "moduleId"); await find(id); await dao.deleteModule(id); res.sendStatus(200);
  });
}

import mongoose, { Schema } from "mongoose";
import { randomUUID } from "node:crypto";
import type { Express, Request } from "express";
import { body, HttpError, param, text } from "../Kambaz/http";

type Todo = { _id: string; title: string; completed: boolean; description: string };
const schema = new Schema<Todo>({
  _id: { type: String, default: () => randomUUID() },
  title: { type: String, required: true, trim: true },
  completed: { type: Boolean, default: false },
  description: { type: String, default: "" },
}, { versionKey: false, bufferCommands: false });
const todos = (mongoose.models.Todo as mongoose.Model<Todo> | undefined) ?? mongoose.model<Todo>("Todo", schema);

export default function Lab6(app: Express) {
  const readTodo = (req: Request, creating = false) => {
    const input = body(req), patch: Partial<Todo> = {};
    if (creating || input.title !== undefined) patch.title = text(input.title, "Title", true).trim();
    if (input.description !== undefined) patch.description = text(input.description, "Description");
    if (input.completed !== undefined) {
      if (typeof input.completed !== "boolean") throw new HttpError(400, "Completed must be a boolean");
      patch.completed = input.completed;
    }
    return patch;
  };
  app.get("/lab6/status", (req, res) => {
    const mongo = mongoose.connection.readyState === 1;
    res.json({ mongo, publicDemo: req.app.locals.publicDemo === true, configured: Boolean(process.env.DATABASE_CONNECTION_STRING),
      database: mongo ? mongoose.connection.name : null,
      ...(mongo ? {} : { message: "MongoDB is not connected. Check the server configuration." }),
    });
  });
  app.use("/lab6/todos", (_req, _res, next) => {
    if (mongoose.connection.readyState !== 1) throw new HttpError(503, "MongoDB is not available");
    next();
  });
  app.get("/lab6/todos", async (req, res) => {
    const completed = req.query.completed;
    if (completed !== undefined && completed !== "true" && completed !== "false") throw new HttpError(400, "Completed must be true or false");
    res.json(await todos.find(completed === undefined ? {} : { completed: completed === "true" }).lean());
  });
  app.get("/lab6/todos/:todoId", async (req, res) => {
    const todo = await todos.findById(param(req, "todoId")).lean();
    if (!todo) throw new HttpError(404, "Todo not found");
    res.json(todo);
  });
  app.post("/lab6/todos", async (req, res) => { res.status(201).json(await todos.create(readTodo(req, true))); });
  app.put("/lab6/todos/:todoId", async (req, res) => {
    const todo = await todos.findByIdAndUpdate(param(req, "todoId"), { $set: readTodo(req) }, { returnDocument: "after", runValidators: true }).lean();
    if (!todo) throw new HttpError(404, "Todo not found");
    res.json(todo);
  });
  app.delete("/lab6/todos/:todoId", async (req, res) => {
    const result = await todos.deleteOne({ _id: param(req, "todoId") });
    if (!result.deletedCount) throw new HttpError(404, "Todo not found");
    res.sendStatus(200);
  });
}

import type { Express, Request } from "express";
import type { Database, Role, User } from "../types";
import { body, currentUser, HttpError, param, publicUser, requireFaculty, requestedUserId, sessionUser, text } from "../http";
import UsersDao from "./dao";
import { isPublicDemo } from "../demo";

export default function UserRoutes(app: Express, db: Database) {
  const dao = UsersDao(db);
  const roles = ["STUDENT", "TA", "FACULTY", "ADMIN"];
  const isStaff = (user: User) => user.role === "FACULTY" || user.role === "ADMIN";
  const readUser = async (req: Request, signup = false): Promise<Omit<User, "_id">> => {
    const input = body(req);
    const username = text(input.username, "Username", true).trim();
    const password = text(input.password, "Password", true);
    if (await dao.findUserByUsername(username)) throw new HttpError(400, "Username already exists");
    const role = signup ? "STUDENT" : input.role ?? "STUDENT";
    if (!roles.includes(String(role))) throw new HttpError(400, "Invalid role");
    return {
      username, password, role: role as Role,
      firstName: text(input.firstName ?? "", "First name"), lastName: text(input.lastName ?? "", "Last name"),
      email: text(input.email ?? "", "Email"), dob: text(input.dob ?? "", "Date of birth"),
    };
  };
  const startSession = async (req: Request, id: string) => {
    await new Promise<void>((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
    req.session.userId = id;
    await new Promise<void>((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
  };
  app.post("/api/users/signin", async (req, res) => {
    const input = body(req);
    const user = await dao.findUserByCredentials(text(input.username, "Username", true).trim(), text(input.password, "Password", true));
    if (!user) throw new HttpError(401, "Invalid username or password");
    await startSession(req, user._id); res.json(publicUser(user));
  });
  app.post("/api/users/signup", async (req, res) => {
    const user = await dao.createUser(await readUser(req, true));
    await startSession(req, user._id); res.status(201).json(publicUser(user));
  });
  app.get("/api/users/profile", async (req, res) => { res.json(publicUser(await currentUser(req, db))); });
  app.post("/api/users/signout", (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("kambaz.sid", { path: "/", httpOnly: true }); res.sendStatus(200);
    });
  });
  app.get("/api/users", requireFaculty(db), async (req, res) => {
    const role = req.query.role === undefined ? undefined : text(req.query.role, "Role");
    const name = req.query.name === undefined ? undefined : text(req.query.name, "Name").trim();
    if (role && !roles.includes(role)) throw new HttpError(400, "Invalid role");
    res.json((await dao.findAllUsers(role as Role | undefined, name)).map(publicUser));
  });
  app.post("/api/users", requireFaculty(db), async (req, res) => { res.status(201).json(publicUser(await dao.createUser(await readUser(req)))); });
  app.get("/api/users/:userId", async (req, res) => {
    const id = await requestedUserId(req, db);
    const user = await dao.findUserById(id);
    if (!user) throw new HttpError(404, "User not found");
    res.json(publicUser(user));
  });
  app.put("/api/users/:userId", async (req, res) => {
    const id = await requestedUserId(req, db);
    const actor = await sessionUser(req, db);
    const user = await dao.findUserById(id);
    if (!user) throw new HttpError(404, "User not found");

    const input = body(req), patch: Partial<User> = {};
    for (const field of ["firstName", "lastName", "email", "dob"] as const) {
      if (input[field] !== undefined) patch[field] = text(input[field], field);
    }
    if (input.username !== undefined) {
      const username = text(input.username, "Username", true).trim();
      const existing = await dao.findUserByUsername(username);
      if (existing && existing._id !== id) throw new HttpError(400, "Username already exists");
      patch.username = username;
    }
    if (input.password !== undefined && input.password !== "") patch.password = text(input.password, "Password", true);
    if ((isPublicDemo(req) || (actor && isStaff(actor))) && id !== actor?._id && input.role !== undefined) {
      if (!roles.includes(String(input.role))) throw new HttpError(400, "Invalid role");
      patch.role = input.role as Role;
    }
    res.json(publicUser((await dao.updateUser(id, patch))!));
  });
  app.delete("/api/users/:userId", requireFaculty(db), async (req, res) => {
    const id = await requestedUserId(req, db);
    if (!await dao.findUserById(id)) throw new HttpError(404, "User not found");
    const actor = await sessionUser(req, db);
    const deletingSelf = id === actor?._id;
    if (deletingSelf && !isPublicDemo(req)) throw new HttpError(400, "Use another faculty account to delete this account");
    await dao.deleteUser(id);
    if (deletingSelf) {
      await new Promise<void>((resolve, reject) => req.session.destroy((error) => error ? reject(error) : resolve()));
      res.clearCookie("kambaz.sid", { path: "/", httpOnly: true });
    }
    res.sendStatus(200);
  });
}

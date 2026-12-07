import "dotenv/config";
import createApp from "./app";
import { connectDatabase, disconnectDatabase } from "./Kambaz/Database/connection";
const port = Number(process.env.PORT || 4000);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("PORT must be a valid port number");
try {
  await connectDatabase();
  const app = createApp();
  const server = app.listen(port, "0.0.0.0", () => console.log(`Kambaz A6 server listening on port ${port}`));
  const stop = () => server.close(() => { void Promise.all([app.locals.sessionStore.close(), disconnectDatabase()]).then(() => process.exit(0)); });
  process.once("SIGTERM", stop); process.once("SIGINT", stop);
} catch (error) {
  // Never log connection strings, credentials, or a driver error containing them.
  console.error(process.env.DATABASE_CONNECTION_STRING ? "MongoDB startup failed. Check database access and server configuration." : "Set DATABASE_CONNECTION_STRING before starting A6.");
  await disconnectDatabase();
  process.exitCode = 1;
}

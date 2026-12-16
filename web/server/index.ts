import express from "express";
import { createServer } from "node:http";
import { serveStatic } from "./static";
import { registerRoutes } from "./routes";
const app = express(),
  server = createServer(app);
app.use(express.json({ limit: "3mb" }));
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
registerRoutes(app);
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    res
      .status(err.status || 500)
      .json({ message: "Could not process this request." });
  },
);
async function run() {
  if (process.env.NODE_ENV === "production") serveStatic(app);
  else {
    const { setupVite } = await import("./vite");
    await setupVite(server, app);
  }
  server.listen(Number(process.env.PORT || 5000), "0.0.0.0");
}
run();

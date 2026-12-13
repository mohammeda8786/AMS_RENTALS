import express from "express";
import mongoose from "mongoose";
import { securityMiddleware } from "./common/middleware/security.middleware.js";
import { errorHandler } from "./common/middleware/error.middleware.js";
import { notFound } from "./common/middleware/notFound.middleware.js";
import apiRouter from "./routes/api.routes.js";

const app = express();

app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : false);
app.use(...securityMiddleware);
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && !req.secure) {
    return res.status(426).json({ success: false, message: "HTTPS is required" });
  }
  return next();
});

app.get("/api/v1/health", (_req, res) => {
  const isDBConnected = mongoose.connection.readyState === 1;
  return res.status(isDBConnected ? 200 : 503).json({
    success: isDBConnected,
    server: "running",
    database: isDBConnected ? "connected" : "unavailable",
    message: "VandiRent API is running",
  });
});

app.use("/api/v1", apiRouter);
app.use(notFound);
app.use(errorHandler);

export default app;

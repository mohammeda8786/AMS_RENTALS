import express from "express";
import mongoose from "mongoose";
import { securityMiddleware } from "./common/middleware/security.middleware.js";
import { errorHandler } from "./common/middleware/error.middleware.js";
import { notFound } from "./common/middleware/notFound.middleware.js";
import { connectDB } from "./config/database.js";
import apiRouter from "./routes/api.routes.js";

const app = express();
const isVercel = process.env.VERCEL === "1";

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "AMS Rentals Backend is running successfully"
    });
});

// Vercel replaces X-Forwarded-For with the client IP, so trust only its edge hop.
app.set("trust proxy", isVercel || process.env.NODE_ENV === "production" ? 1 : false);
if (isVercel) {
  app.use((req, res, next) => {
    if (req.ip === req.socket.remoteAddress) {
      return res.status(503).json({ success: false, message: "Client IP forwarding is unavailable" });
    }
    return next();
  });
}
app.use(...securityMiddleware);
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && !req.secure) {
    return res.status(426).json({ success: false, message: "HTTPS is required" });
  }
  return next();
});

if (isVercel) {
  app.use(async (req, res, next) => {
    try {
      await connectDB();
      return next();
    } catch (error) {
      if (req.path === "/api/v1/health") {
        return res.status(503).json({
          success: false,
          server: "running",
          database: "unavailable",
          message: "VandiRent API is running",
        });
      }
      return next(error);
    }
  });
}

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

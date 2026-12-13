import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";

import { env } from "../../config/env.js";

export const securityMiddleware = [
    helmet(),

    cors({
        origin: (origin, callback) => {
            const allowedOrigins = new Set([
                env.clientUrl,
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ].filter(Boolean));
            callback(null, !origin || allowedOrigins.has(origin));
        },
        credentials: true,
    }),

    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 100,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        validate: { forwardedHeader: process.env.VERCEL !== "1" },

        message: {
            success: false,
            message: "Too many requests. Please try again later."
        }
    })
];
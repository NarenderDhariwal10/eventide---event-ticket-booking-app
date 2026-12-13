import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { fileURLToPath, pathToFileURL } from "node:url";
import dotenv from "dotenv";
import { connectDatabase } from "./config/database.js";
import authRoutes from "./routes/auth.js";
import eventRoutes from "./routes/events.js";
import bookingRoutes from "./routes/bookings.js";
import { errorHandler } from "./middleware/errors.js";
import { issueToken } from "./middleware/auth.js";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

export function createApp() {
    const app = express();
    app.disable("x-powered-by");
    app.use(helmet());
    app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") ?? true }));
    app.use(express.json({ limit: "20kb" }));
    app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }));
    app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
    app.use("/api/auth", authRoutes);
    app.use("/api/events", eventRoutes);
    app.use("/api/bookings", bookingRoutes);
    app.use(errorHandler);
    app.locals.issueToken = issueToken;
    return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = Number(process.env.PORT ?? 4000);
    try {
      await connectDatabase();
      createApp().listen(port, () => {
        console.log(`Eventide API is listening on port ${port}.`);
      });
    } catch (error) {
      console.error("Unable to start the API.", error);
      process.exitCode = 1;
    }
}

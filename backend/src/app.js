import express from "express";
import cors from "cors";
import { healthRouter } from "./routes/health.routes.js";
import { debugRouter } from "./routes/debug.routes.js";

export const app = express();

app.use(cors());
app.use(express.json({ limit: "200kb" }));

app.use("/api", healthRouter);
app.use("/api", debugRouter);

app.use((err, req, res, next) => {
  console.error("🔥 Error:", err);
  res.status(500).json({ message: "Internal server error" });
});

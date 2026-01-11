// src/routes/debug.routes.js
import { Router } from "express";
import { generateDebugReport } from "../services/aiDebug.service.js";

export const debugRouter = Router();

debugRouter.post("/debug", async (req, res) => {
  try {
    const { errorText, subject = "auto" } = req.body ?? {};

    // Keep subject flexible; "auto" should have been handled upstream,
    // but we won't trust it here.
    const result = await generateDebugReport({
      errorText,
      subject: subject === "auto" ? "generic" : subject,
    });

    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.status(200).json({
      subject: result.data.subject,
      summary: result.data.summary,
      rootCauses: result.data.rootCauses,
      confirmSteps: result.data.confirmSteps,
      fixSteps: result.data.fixSteps,
      prevention: result.data.prevention,
      nextIfFails: result.data.nextIfFails,
      meta: result.meta,
    });
  } catch (err) {
    // Never leak stack traces to the client
    return res.status(500).json({
      error: "Internal error while generating debug report. Try again with a shorter snippet.",
    });
  }
});

import OpenAI from "openai";
import { getEnv } from "../config/env.js";

const client = new OpenAI({ apiKey: getEnv("OPENAI_API_KEY") });

const SUBJECTS = [
  "java","nodejs","python","aws","azure","gcp","docker","kubernetes","react","generic"
];

const OUTPUT_SCHEMA = {
  subject: "nodejs | java | python | aws | azure | gcp | docker | kubernetes | react | generic",
  summary: "1–2 sentence plain English explanation",
  rootCauses: [{ rank: 1, cause: "…" }, { rank: 2, cause: "…" }, { rank: 3, cause: "…" }],
  confirmSteps: ["command or check", "command or check"],
  fixSteps: ["step 1", "step 2", "step 3"],
  prevention: ["best practice", "best practice"],
  nextIfFails: "Exactly what the user should paste next"
};

function safeClampText(text, maxChars) {
  const t = String(text ?? "").trim();
  if (!t) return { ok: false, value: "", reason: "EMPTY" };
  if (t.length > maxChars) return { ok: false, value: "", reason: "TOO_LONG", maxChars };
  return { ok: true, value: t };
}

function normalizeSubject(subject) {
  const s = String(subject ?? "").toLowerCase().trim();
  return SUBJECTS.includes(s) ? s : "generic";
}

function cleanList(arr, fallback) {
  const a = Array.isArray(arr) ? arr.map(x => String(x ?? "").trim()).filter(Boolean) : [];
  return a.length ? a : fallback;
}

function enforceContract(obj, subjectFallback = "generic") {
  const out = {
    subject: normalizeSubject(obj?.subject ?? subjectFallback),
    summary: String(obj?.summary ?? "").trim() || "Could not summarize the issue clearly.",
    rootCauses: Array.isArray(obj?.rootCauses) ? obj.rootCauses : [],
    confirmSteps: Array.isArray(obj?.confirmSteps) ? obj.confirmSteps : [],
    fixSteps: Array.isArray(obj?.fixSteps) ? obj.fixSteps : [],
    prevention: Array.isArray(obj?.prevention) ? obj.prevention : [],
    nextIfFails: String(obj?.nextIfFails ?? "").trim() ||
      "Paste the full stack trace, the exact command you ran, and your environment/version details."
  };

  const rc = out.rootCauses
    .map(x => ({ rank: Number(x?.rank) || 0, cause: String(x?.cause ?? "").trim() }))
    .filter(x => x.cause)
    .sort((a,b) => a.rank - b.rank);

  out.rootCauses = [1,2,3].map((r, i) => {
    const found = rc.find(x => x.rank === r) || rc[i];
    return {
      rank: r,
      cause: found?.cause || (r === 1
        ? "Most likely: missing configuration / wrong environment / missing dependency."
        : r === 2
          ? "Second likely: incompatible version or incorrect runtime/service endpoint."
          : "Third likely: permissions/networking issue or an unexpected networking/host mismatch.")
    };
  });

  out.confirmSteps = cleanList(out.confirmSteps, [
    "Re-run the failing command and paste the full output (text, not screenshots).",
    "Paste your runtime + OS versions and what changed right before it started failing."
  ]);

  out.fixSteps = cleanList(out.fixSteps, [
    "Apply the smallest change that addresses root cause #1.",
    "Restart/redeploy and re-test the exact failing flow/command.",
    "If still failing, collect the requested next details and retry."
  ]);

  out.prevention = cleanList(out.prevention, [
    "Add a minimal reproducible test/health check for this failure mode.",
    "Pin versions and document environment assumptions (runtime, ports, credentials)."
  ]);

  return out;
}

function extractFirstJsonObject(text) {
  const s = String(text || "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return "";
  return s.slice(start, end + 1);
}

function detectPlatformHints(errorText) {
  const t = String(errorText || "");
  const hints = new Set();

  // Hard OS truth from runtime
  if (process.platform === "win32") hints.add("windows");
  if (process.platform === "darwin") hints.add("macos");
  if (process.platform === "linux") hints.add("linux");

  // Extra context signals
  if (/[A-Z]:\\/.test(t) || /PowerShell/i.test(t) || /cmd\.exe/i.test(t) || /Windows/i.test(t)) hints.add("windows");
  if (/WSL/i.test(t) || /wsl\.exe/i.test(t)) hints.add("wsl");
  if (/docker/i.test(t) || /Docker Desktop/i.test(t)) hints.add("docker");

  return Array.from(hints);
}

export async function generateDebugReport({ errorText, subject }) {
  const maxChars = Number(getEnv("MAX_ERROR_CHARS", "9000"));
  const clamp = safeClampText(errorText, maxChars);
  if (!clamp.ok) {
    const msg = clamp.reason === "EMPTY"
      ? "Paste an error/stack trace/logs. Empty input gives useless output."
      : `Input too long. Keep it under ${clamp.maxChars} characters and paste only the relevant error/stack trace.`;
    return { ok: false, status: 400, error: msg };
  }

  const model = getEnv("OPENAI_MODEL", "gpt-5.2");
  const subjectNorm = normalizeSubject(subject);
  const platformHints = detectPlatformHints(clamp.value);

  const system = `You are an expert debugging assistant for developers.

You MUST respond with ONLY valid JSON (no markdown, no backticks, no extra text).
Return JSON that EXACTLY matches this schema:
${JSON.stringify(OUTPUT_SCHEMA, null, 2)}

Hard rules:
- rootCauses must contain EXACTLY 3 items with rank 1,2,3
- confirmSteps/fixSteps/prevention: 2–6 items, each item is ONE command or ONE check (no chained mega-commands)
- nextIfFails: request 3–5 specific things to paste (bulleted in one sentence separated by semicolons)

Platform enforcement:
- Platform hints: ${platformHints.join(", ")}
- If platform includes "windows": you MUST include Windows/PowerShell commands (e.g., Test-NetConnection, netstat, Get-Service).
- If platform includes "windows": do NOT use sudo/systemctl/ss/journalctl unless you ALSO provide a Windows equivalent on the same step.
- Prefer cross-platform where possible:
  - Port test: Windows "Test-NetConnection 127.0.0.1 -Port <p>"; macOS/Linux "nc -vz 127.0.0.1 <p>"
  - Listener check: Windows "netstat -ano | findstr :<p>"; macOS/Linux "lsof -iTCP:<p> -sTCP:LISTEN"

Safety:
- Do NOT recommend opening services to the network (listen_addresses='*', 0.0.0.0) unless user explicitly needs remote access.`;

  const user = `Subject: ${subjectNorm}
Error/logs/stack trace:
${clamp.value}`;

  let parsed = null;

  try {
    const resp = await client.responses.create({
      model,
      input: [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      temperature: 0.2,
      max_output_tokens: 900
    });

    const raw = resp.output_text?.trim() || "";
    const jsonText = extractFirstJsonObject(raw) || raw;
    parsed = jsonText ? JSON.parse(jsonText) : null;
  } catch (e) {
    const fallback = enforceContract({}, subjectNorm);
    return {
      ok: true,
      status: 200,
      data: {
        ...fallback,
        summary: "Model output could not be parsed as strict JSON. Returning a safe fallback response.",
        nextIfFails:
          "Paste: full stack trace; exact command you ran; OS/runtime versions; relevant env/config (redact secrets); last change you made before it broke."
      },
      meta: { model, subjectDetected: subjectNorm, platformHints, note: "Fallback due to AI parse/API error" }
    };
  }

  const data = enforceContract(parsed, subjectNorm);

  return {
    ok: true,
    status: 200,
    data,
    meta: { model, subjectDetected: subjectNorm, platformHints }
  };
}

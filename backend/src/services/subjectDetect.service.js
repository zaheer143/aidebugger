import OpenAI from "openai";
import { env } from "../config/env.js";

const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });

const SUBJECTS = [
  "java",
  "nodejs",
  "python",
  "aws",
  "azure",
  "gcp",
  "docker",
  "kubernetes",
  "react",
  "generic"
];

function normalize(s) {
  return String(s || "").toLowerCase().trim();
}

/**
 * If allowDirect: true, we accept user-provided subject string and normalize to supported.
 * Otherwise we do AI detection on error text.
 */
export async function detectSubject(input, opts = {}) {
  const { allowDirect = false } = opts;

  if (allowDirect) {
    const s = normalize(input);

    // map aliases
    const map = {
      node: "nodejs",
      "node.js": "nodejs",
      js: "nodejs",
      javascript: "nodejs",
      py: "python",
      k8s: "kubernetes",
      kube: "kubernetes",
      kubernetes: "kubernetes",
      reactjs: "react",
      react: "react",
      gcp: "gcp",
      google: "gcp",
      "google cloud": "gcp",
      aws: "aws",
      amazon: "aws",
      azure: "azure",
      ms: "azure",
      microsoft: "azure",
      java: "java",
      docker: "docker",
      generic: "generic",
      auto: "generic"
    };

    const mapped = map[s] || s;
    return SUBJECTS.includes(mapped) ? mapped : "generic";
  }

  // AI detection mode
  const errorText = String(input || "").slice(0, 3000);

  const prompt = `
Classify the following error/log into exactly ONE subject from this list:
${SUBJECTS.join(", ")}

Rules:
- Return only the subject token, nothing else.
- If unsure, return "generic".

Error:
<<<
${errorText}
>>>
`.trim();

  const resp = await client.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5.2",
    input: prompt,
    max_output_tokens: 20
  });

  const token = normalize(resp.output_text || "");
  const cleaned = token.split(/\s+/)[0].replace(/[^a-z]/g, "");

  return SUBJECTS.includes(cleaned) ? cleaned : "generic";
}

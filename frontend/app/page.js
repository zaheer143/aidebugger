"use client";

import { useMemo, useState } from "react";
import CopyButton from "../components/CopyButton.jsx";

const SUBJECTS = [
  { value: "auto", label: "Auto-detect" },
  { value: "java", label: "Java" },
  { value: "nodejs", label: "Node.js" },
  { value: "python", label: "Python" },
  { value: "aws", label: "AWS" },
  { value: "azure", label: "Azure" },
  { value: "gcp", label: "GCP" },
  { value: "docker", label: "Docker" },
  { value: "kubernetes", label: "Kubernetes" },
  { value: "react", label: "React" },
  { value: "generic", label: "Generic" }
];

function asBullets(arr) {
  return Array.isArray(arr) ? arr.filter(Boolean) : [];
}

export default function Page() {
  const [errorText, setErrorText] = useState("");
  const [subject, setSubject] = useState("auto");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [result, setResult] = useState(null);

  const apiBase = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8080";

  const canSubmit = useMemo(() => errorText.trim().length > 0 && !loading, [errorText, loading]);

  async function onSubmit() {
    setApiError("");
    setResult(null);

    const trimmed = errorText.trim();
    if (!trimmed) {
      setApiError("Paste an error / stack trace / logs first.");
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch(`${apiBase}/api/debug`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ errorText: trimmed, subject })
      });

      const data = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        setApiError(data?.error || "Request failed. Try again with a shorter snippet.");
        return;
      }

      setResult(data);
    } catch (e) {
      setApiError("Could not reach backend. Check NEXT_PUBLIC_API_BASE and that backend is running.");
    } finally {
      setLoading(false);
    }
  }

  function onClear() {
    setErrorText("");
    setResult(null);
    setApiError("");
  }

  const subjectBadge = result?.subject ? `Subject: ${result.subject}` : "Ready";

  const rootCausesText = useMemo(() => {
    if (!result?.rootCauses) return "";
    return result.rootCauses
      .map((x) => `#${x.rank}: ${x.cause}`)
      .join("\n");
  }, [result]);

  const confirmText = useMemo(() => asBullets(result?.confirmSteps).join("\n"), [result]);
  const fixText = useMemo(() => asBullets(result?.fixSteps).join("\n"), [result]);
  const preventionText = useMemo(() => asBullets(result?.prevention).join("\n"), [result]);

  return (
    <div className="container">
      <div className="header">
        <div className="title">
          <h1>AI Debugging Assistant</h1>
          <p>
            Paste an error / stack trace / logs. Get: plain-English explanation, top 3 root causes (ranked),
            verification commands, minimal fix steps, prevention, and exactly what to paste next if it still fails.
          </p>
        </div>
        <div className="badge">{subjectBadge}</div>
      </div>

      <div className="card">
        <div className="cardBody">
          <div className="row">
            <div>
              <div className="label">Error / stack trace / logs</div>
              <textarea
                className="textarea"
                placeholder={`Example:\nError: connect ECONNREFUSED 127.0.0.1:5432\n...\n\nOr paste a Java stack trace / kubectl logs / CI output.`}
                value={errorText}
                onChange={(e) => setErrorText(e.target.value)}
              />
              <div className="toolbar">
                <button className="ghost" onClick={onClear} disabled={loading}>
                  Clear
                </button>
                <span className="badge">
                  API: {apiBase}
                </span>
              </div>
            </div>

            <div>
              <div className="label">Subject</div>
              <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={loading}>
                {SUBJECTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>

              <div className="label" style={{ marginTop: 12 }}>
                Tips
              </div>
              <div className="mono">
                • Paste text, not screenshots{"\n"}
                • Include the command you ran{"\n"}
                • Keep only relevant logs
              </div>
            </div>

            <div>
              <div className="label">Run</div>
              <button className="button" onClick={onSubmit} disabled={!canSubmit}>
                {loading ? "Debugging…" : "Debug This"}
              </button>
            </div>
          </div>

          {apiError ? <div className="errorBox">{apiError}</div> : null}

          {result ? (
            <>
              <div className="hr" />

              <div className="section">
                <div className="sectionHeader">
                  <div className="sectionTitle">What happened</div>
                  <CopyButton text={result.summary} />
                </div>
                <div className="mono">{result.summary}</div>
              </div>

              <div className="hr" />

              <div className="grid2">
                <div className="section">
                  <div className="sectionHeader">
                    <div className="sectionTitle">Most likely root causes (ranked)</div>
                    <CopyButton text={rootCausesText} />
                  </div>
                  <div className="mono">{rootCausesText}</div>
                </div>

                <div className="section">
                  <div className="sectionHeader">
                    <div className="sectionTitle">If still failing, paste next</div>
                    <CopyButton text={result.nextIfFails} />
                  </div>
                  <div className="mono">{result.nextIfFails}</div>
                </div>
              </div>

              <div className="hr" />

              <div className="grid2">
                <div className="section">
                  <div className="sectionHeader">
                    <div className="sectionTitle">How to confirm</div>
                    <CopyButton text={confirmText} />
                  </div>
                  <ol className="list">
                    {asBullets(result.confirmSteps).map((x, i) => (
                      <li key={i} className="mono" style={{ marginBottom: 8 }}>
                        {x}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="section">
                  <div className="sectionHeader">
                    <div className="sectionTitle">Fix steps (minimal, ordered)</div>
                    <CopyButton text={fixText} />
                  </div>
                  <ol className="list">
                    {asBullets(result.fixSteps).map((x, i) => (
                      <li key={i} className="mono" style={{ marginBottom: 8 }}>
                        {x}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="hr" />

              <div className="section">
                <div className="sectionHeader">
                  <div className="sectionTitle">Prevent it next time</div>
                  <CopyButton text={preventionText} />
                </div>
                <ol className="list">
                  {asBullets(result.prevention).map((x, i) => (
                    <li key={i} className="mono" style={{ marginBottom: 8 }}>
                      {x}
                    </li>
                  ))}
                </ol>
              </div>

              {result?.meta ? (
                <>
                  <div className="hr" />
                  <div className="badge">
                    Model: {result.meta.model || "unknown"} • Detected: {result.meta.subjectDetected || "unknown"}
                  </div>
                </>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

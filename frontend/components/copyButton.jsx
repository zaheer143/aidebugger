"use client";

import { useState } from "react";

export default function CopyButton({ text, disabled }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 900);
    } catch {
      // silent
    }
  }

  return (
    <button className="smallBtn" onClick={onCopy} disabled={disabled || !text}>
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

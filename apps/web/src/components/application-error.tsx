"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Copy, Home, RefreshCw } from "lucide-react";
import type { CSSProperties } from "react";

type ApplicationErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// Diagnostics must not include query tokens, credentials, or email addresses.
function redactDiagnostic(value: string): string {
  return value
    .replace(/https?:\/\/[^\s)]+/g, (raw) => {
      try {
        const url = new URL(raw);
        return `${url.origin}${url.pathname}${url.search || url.hash ? "[parameters removed]" : ""}`;
      } catch {
        return "[URL removed]";
      }
    })
    .replace(/\bBearer\s+\S+/gi, "Bearer [removed]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[token removed]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email removed]")
    .slice(0, 16000);
}

const buttonStyle: CSSProperties = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
  padding: "10px 14px", minHeight: 44, border: "1px solid var(--error-border, #64766e)", borderRadius: 6,
  background: "var(--error-button, #203b31)", color: "var(--error-foreground, #f3f5f4)", cursor: "pointer", font: "inherit",
  textDecoration: "none", whiteSpace: "normal"
};

export function ApplicationError({ error, reset }: ApplicationErrorProps) {
  const [context, setContext] = useState("");
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    setContext([
      `Time: ${new Date().toISOString()}`,
      `Page: ${window.location.pathname}`,
      `Browser: ${navigator.userAgent}`
    ].join("\n"));
    setCopyStatus("");
  }, [error]);

  const diagnostic = redactDiagnostic([
    "ZORIA client error",
    context,
    `Name: ${error.name || "Error"}`,
    `Message: ${error.message || "Unknown error"}`,
    error.digest ? `Digest: ${error.digest}` : "",
    `Stack:\n${error.stack || "Stack unavailable"}`
  ].filter(Boolean).join("\n\n"));

  const copyDiagnostic = async () => {
    try {
      await navigator.clipboard.writeText(diagnostic);
      setCopyStatus("Діагностику скопійовано.");
    } catch {
      setCopyStatus("Не вдалося скопіювати. Виділіть текст нижче або надішліть скріншот.");
    }
  };

  return (
    <main style={{ padding: "32px 16px", width: "100%", boxSizing: "border-box", color: "var(--error-foreground, #f3f5f4)", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }}>
      <section aria-labelledby="application-error-title" style={{ maxWidth: 900, margin: "0 auto", minWidth: 0 }}>
        <AlertTriangle size={28} color="var(--error-accent, #efbf65)" aria-hidden="true" />
        <h1 id="application-error-title" style={{ fontSize: 24, margin: "12px 0" }}>Не вдалося відобразити сторінку</h1>
        <p>Скопіюйте діагностику та надішліть адміністратору разом з описом останньої дії.</p>
        <p style={{ overflowWrap: "anywhere", color: "var(--error-accent, #efbf65)" }} role="alert">{redactDiagnostic(error.message || "Невідома помилка")}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "20px 0" }}>
          <button type="button" style={buttonStyle} onClick={() => void copyDiagnostic()}><Copy size={18} aria-hidden="true" />Копіювати діагностику</button>
          <button type="button" style={buttonStyle} onClick={reset}><RefreshCw size={18} aria-hidden="true" />Спробувати ще раз</button>
          <a href="/" style={buttonStyle}><Home size={18} aria-hidden="true" />На дешборд</a>
        </div>
        <p role="status" style={{ minHeight: 24 }}>{copyStatus}</p>
        <details open>
          <summary style={{ cursor: "pointer", padding: "8px 0" }}>Технічна діагностика</summary>
          <pre style={{ background: "var(--error-surface, #101c17)", border: "1px solid var(--error-border, #64766e)", borderRadius: 6, padding: 16, fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: "55vh", overflow: "auto" }}>{diagnostic}</pre>
        </details>
      </section>
    </main>
  );
}

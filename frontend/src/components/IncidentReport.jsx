import ReactMarkdown from "react-markdown";
import SeverityBadge from "./SeverityBadge.jsx";

export default function IncidentReport({ result, onReset }) {
  const md = result?.incident_report_markdown || "";
  const severity = result?.severity || "P4";

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "loglens-report.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const downloadMd = () => {
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "loglens-report.md";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const copyMd = async () => {
    await navigator.clipboard.writeText(md);
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="font-sans text-xl font-semibold">Incident report</h2>
        <SeverityBadge severity={severity} />
      </div>

      <div className="prose prose-invert max-w-none rounded border border-white/10 bg-black/60 p-6 prose-headings:font-sans prose-p:font-mono prose-p:text-sm prose-li:font-mono">
        <ReactMarkdown>{md}</ReactMarkdown>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={copyMd}
          className="rounded border border-ll-muted px-4 py-2 font-sans text-sm text-white hover:border-ll-accent"
        >
          Copy Markdown
        </button>
        <button
          type="button"
          onClick={downloadJson}
          className="rounded border border-ll-muted px-4 py-2 font-sans text-sm text-white hover:border-ll-accent"
        >
          Download JSON
        </button>
        <button
          type="button"
          onClick={downloadMd}
          className="rounded border border-ll-muted px-4 py-2 font-sans text-sm text-white hover:border-ll-accent"
        >
          Download Markdown
        </button>
        <button
          type="button"
          onClick={onReset}
          className="rounded bg-ll-accent px-4 py-2 font-sans text-sm font-semibold text-black"
        >
          Analyse Another
        </button>
      </div>
    </div>
  );
}

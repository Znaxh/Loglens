import { useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import SeverityBadge from "./SeverityBadge.jsx";

function sevToP(c) {
  const s = (c.severity || "").toLowerCase();
  if (s === "critical") return "P1";
  if (s === "high") return "P2";
  if (s === "medium") return "P3";
  return "P4";
}

export default function ErrorClusters({ clusters }) {
  const sorted = [...(clusters || [])].sort((a, b) => (b.count || 0) - (a.count || 0));

  if (!sorted.length) {
    return (
      <div className="flex items-center gap-2 rounded border border-ll-accent/30 bg-black/40 p-6 text-ll-accent">
        <Check className="h-6 w-6" />
        <span className="font-sans">No error clusters detected</span>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {sorted.map((c) => (
        <ClusterCard key={c.cluster_id + c.representative_message} c={c} />
      ))}
    </div>
  );
}

function ClusterCard({ c }) {
  const [open, setOpen] = useState(false);
  const msg = c.representative_message || "";
  const short = msg.length > 80 ? `${msg.slice(0, 80)}…` : msg;

  return (
    <div className="rounded border border-white/10 bg-black/50 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-sm text-white">{short}</p>
        <SeverityBadge severity={sevToP(c)} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ll-muted">
        <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-ll-accent">
          {c.count} occurrences
        </span>
        <span className="font-mono">
          {c.first_seen?.slice(11, 19) || "?"} → {c.last_seen?.slice(11, 19) || "?"}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="mt-3 flex items-center gap-1 text-sm text-ll-warn"
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        Samples
      </button>
      {open && (
        <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 font-mono text-xs text-ll-muted">
          {(c.sample_messages || []).map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

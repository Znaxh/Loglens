import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

const STEPS = [
  "Parsing logs…",
  "Detecting anomalies…",
  "Clustering errors…",
  "Building timeline…",
  "Identifying root cause…",
  "Generating report…",
];

export default function AnalysisPipeline({ active, finished }) {
  const [step, setStep] = useState(0);
  const [started] = useState(() => Date.now());

  useEffect(() => {
    if (!active) {
      setStep(0);
      return;
    }
    if (finished) {
      setStep(STEPS.length);
      return;
    }
    const id = setInterval(() => {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    }, 500);
    return () => clearInterval(id);
  }, [active, finished]);

  const elapsed = Math.floor((Date.now() - started) / 1000);

  return (
    <div className="mx-auto max-w-xl space-y-4 p-6 font-sans">
      <div className="flex justify-between text-sm text-ll-muted">
        <span>Pipeline</span>
        <span className="font-mono">{elapsed}s elapsed</span>
      </div>
      <ul className="space-y-3">
        {STEPS.map((label, i) => {
          const done = finished || i < step;
          const running = active && !finished && i === step;
          return (
            <li
              key={label}
              className="flex items-center gap-3 rounded border border-white/10 bg-black/50 px-4 py-3"
            >
              {done ? (
                <Check className="h-5 w-5 shrink-0 text-ll-accent" />
              ) : running ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-ll-warn" />
              ) : (
                <span className="h-5 w-5 shrink-0 rounded border border-ll-muted" />
              )}
              <span className={done ? "text-white" : "text-ll-muted"}>{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

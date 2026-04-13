import { useState } from "react";
import { Activity } from "lucide-react";
import AnalysisPipeline from "./components/AnalysisPipeline.jsx";
import AnomalyChart from "./components/AnomalyChart.jsx";
import ErrorClusters from "./components/ErrorClusters.jsx";
import IncidentReport from "./components/IncidentReport.jsx";
import LogUploader from "./components/LogUploader.jsx";
import { analyseLogs } from "./lib/api.js";

export default function App() {
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [pipeDone, setPipeDone] = useState(false);

  const reset = () => {
    setPhase("idle");
    setResult(null);
    setError(null);
    setPipeDone(false);
  };

  const handleSubmit = async ({ logText, logFile }) => {
    setError(null);
    setPhase("analysing");
    setPipeDone(false);
    try {
      const data = await analyseLogs({ logText, logFile });
      setResult(data);
      setPipeDone(true);
      setTimeout(() => {
        setPhase("complete");
      }, 400);
    } catch (e) {
      setError(e.message || "Request failed");
      setPhase("idle");
    }
  };

  return (
    <div className="min-h-screen bg-ll-bg">
      <header className="border-b border-white/10 bg-black/60 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <Activity className="h-8 w-8 text-ll-accent" />
          <div>
            <h1 className="font-sans text-2xl font-bold tracking-tight">LogLens</h1>
            <p className="font-mono text-xs text-ll-muted">Ops-grade log intelligence</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl pb-16">
        {error && (
          <div className="mx-6 mt-4 rounded border border-[#ff4444]/50 bg-[#ff4444]/10 px-4 py-3 font-mono text-sm text-[#ff8888]">
            {error}
          </div>
        )}

        {phase === "idle" && (
          <LogUploader onSubmit={handleSubmit} disabled={false} />
        )}

        {phase === "analysing" && (
          <>
            <AnalysisPipeline active finished={pipeDone} />
            <p className="text-center font-mono text-xs text-ll-muted">Contacting API…</p>
          </>
        )}

        {phase === "complete" && result && (
          <div className="space-y-10">
            <AnomalyChart result={result} />
            <div className="px-6">
              <h2 className="mb-4 font-sans text-lg text-ll-muted">Error clusters</h2>
              <ErrorClusters clusters={result.error_clusters} />
            </div>
            <IncidentReport result={result} onReset={reset} />
          </div>
        )}
      </main>
    </div>
  );
}

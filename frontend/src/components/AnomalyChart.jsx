import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function bucketKey(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  d.setSeconds(0, 0);
  return d.toISOString();
}

export default function AnomalyChart({ result }) {
  const timeline = result?.timeline || [];
  const anomalies = result?.anomalies || [];

  const buckets = {};
  for (const ev of timeline) {
    const k = bucketKey(ev.timestamp);
    if (!k) continue;
    if (!buckets[k]) buckets[k] = { t: k, info: 0, warning: 0, error: 0, total: 0 };
    const sev = (ev.severity || "").toLowerCase();
    buckets[k].total += 1;
    if (sev === "critical" || sev === "high") buckets[k].error += 1;
    else if (sev === "medium") buckets[k].warning += 1;
    else buckets[k].info += 1;
  }

  const chartData = Object.values(buckets).sort((a, b) => a.t.localeCompare(b.t));
  const anomalyTimes = anomalies.map((a) => a.timestamp).filter(Boolean);

  if (chartData.length === 0) {
    const summary = result?.summary || {};
    const dist = [
      { name: "INFO-ish", v: Math.max(0, 1 - (summary.error_rate || 0) - (summary.warning_rate || 0)) },
      { name: "WARN", v: summary.warning_rate || 0 },
      { name: "ERR", v: summary.error_rate || 0 },
    ];
    return (
      <div className="h-72 w-full rounded border border-white/10 bg-black/40 p-4">
        <h3 className="mb-2 font-sans text-sm text-ll-muted">Level distribution (no timestamps)</h3>
        <ResponsiveContainer width="100%" height="90%">
          <BarChart data={dist}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="name" stroke="#888" />
            <YAxis stroke="#888" />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #333" }}
              labelStyle={{ color: "#fff" }}
            />
            <Bar dataKey="v" fill="#00ff88" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-72 w-full rounded border border-white/10 bg-black/40 p-4">
      <h3 className="mb-2 font-sans text-sm text-ll-muted">Volume / minute</h3>
      <ResponsiveContainer width="100%" height="90%">
        <AreaChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis dataKey="t" tickFormatter={(v) => v.slice(11, 16)} stroke="#888" />
          <YAxis stroke="#888" />
          <Tooltip
            contentStyle={{ background: "#111", border: "1px solid #333" }}
            labelStyle={{ color: "#fff" }}
          />
          <Area type="monotone" dataKey="info" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.35} />
          <Area type="monotone" dataKey="warning" stackId="1" stroke="#ffaa00" fill="#ffaa00" fillOpacity={0.45} />
          <Area type="monotone" dataKey="error" stackId="1" stroke="#ff4444" fill="#ff4444" fillOpacity={0.5} />
          {anomalyTimes.map((ts) => {
            const k = bucketKey(ts);
            if (!k) return null;
            return (
              <ReferenceLine
                key={ts}
                x={k}
                stroke="#ff4444"
                strokeDasharray="4 4"
              />
            );
          })}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

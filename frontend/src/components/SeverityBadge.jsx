export default function SeverityBadge({ severity }) {
  const s = severity || "P4";
  const styles = {
    P1: "bg-[#ff4444] text-white animate-pulse",
    P2: "bg-orange-600 text-white",
    P3: "bg-[#ffaa00] text-black",
    P4: "bg-[#00ff88] text-black",
  };
  return (
    <span
      className={`inline-flex items-center rounded px-3 py-1 font-mono text-sm font-semibold ${styles[s] || styles.P4}`}
    >
      {s}
    </span>
  );
}

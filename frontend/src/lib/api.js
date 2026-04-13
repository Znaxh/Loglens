const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function analyseLogs({ logText, logFile }) {
  const formData = new FormData();
  if (logFile) formData.append("log_file", logFile);
  else formData.append("log_text", logText);

  const response = await fetch(`${BASE_URL}/api/analyse`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let errBody = {};
    try {
      errBody = await response.json();
    } catch {
      /* ignore */
    }
    const msg =
      errBody.message ||
      errBody.detail?.message ||
      (typeof errBody.detail === "string" ? errBody.detail : null) ||
      "Analysis failed";
    throw new Error(msg);
  }

  return response.json();
}

export async function getHealth() {
  const response = await fetch(`${BASE_URL}/api/health`);
  return response.json();
}

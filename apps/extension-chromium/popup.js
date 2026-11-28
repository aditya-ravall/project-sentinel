const status = document.getElementById("status");
chrome.runtime.sendMessage({ type: "GET_STATE" }).then((result) => {
  if (!result?.ok) throw new Error(result?.error || "Could not read extension state.");
  status.textContent = `${String(result.status).toUpperCase()} · ${result.managedRuleCount} Sentinel-managed dynamic rule(s). Installation state only; per-request matching is not observed.`;
}).catch((error) => { status.textContent = error.message; });
document.getElementById("open").addEventListener("click", () => chrome.runtime.openOptionsPage());

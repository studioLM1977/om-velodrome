// Run on a scheduler every minute, or as a long-running process with --watch.
// The token stays in the server environment and is never placed in a URL.
const { OM_PUSH_ORIGIN, CRON_SECRET } = process.env;
if (!OM_PUSH_ORIGIN || !CRON_SECRET || CRON_SECRET.length < 32) {
  throw new Error("OM_PUSH_ORIGIN et CRON_SECRET sont requis.");
}
const url = new URL("/api/om/push/dispatch", OM_PUSH_ORIGIN);
if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
  throw new Error("HTTPS requis.");
}
async function run() {
  try {
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${CRON_SECRET}` },
      redirect: "error", signal: AbortSignal.timeout(45000),
    });
    if (response.ok) {
      const result = await response.json();
      console.log(new Date().toISOString(), result.status, result.sent ?? 0);
      return result.status !== "unavailable";
    }
    console.error("Échec du suivi HTTP", response.status);
  } catch {
    console.error("Service de suivi injoignable.");
  }
  return false;
}
if (process.argv.includes("--watch")) {
  setInterval(run, 60000);
  await run();
} else if (!await run()) process.exitCode = 1;

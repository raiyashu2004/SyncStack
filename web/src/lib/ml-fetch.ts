export async function mlFetch(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000,
) {
  const token = process.env.ML_SERVICE_TOKEN;
  const target = new URL(url);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname);
  if (!local && (target.protocol !== "https:" || !token || token.length < 32))
    throw new Error("ML transport not configured");
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", "Bearer " + token);
  return fetch(url, {
    ...options,
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

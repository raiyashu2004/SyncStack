// Keep form error handling consistent when the connection drops or a proxy returns HTML.
export async function clientRequest(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  try {
    const response = await fetch(path, init);
    if (response.headers.get("content-type")?.includes("application/json"))
      return response;
  } catch {
    // The server may have committed a write. Do not retry it automatically.
  }
  return Response.json(
    {
      error: "Couldn’t confirm the request. Check your connection and refresh.",
    },
    { status: 503 },
  );
}

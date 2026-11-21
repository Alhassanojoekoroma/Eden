export class RequestError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function send<T>(
  path: string,
  payload: unknown,
  method = "POST",
): Promise<T> {
  let response: Response;
  const interrupted = () =>
    new RequestError(
      "NETWORK",
      "Connection interrupted. Your answer is still here.",
    );
  if (!navigator.onLine) throw interrupted();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  let data;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    data = await response.json().catch(() => null);
  } catch {
    throw interrupted();
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok || data === null)
    throw new RequestError(
      data?.code || "SERVICE_UNAVAILABLE",
      data?.message || "EDEN is unavailable. Try again.",
    );
  return data as T;
}

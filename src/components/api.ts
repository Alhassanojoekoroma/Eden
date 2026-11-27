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
  signal?: AbortSignal,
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
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel, { once: true });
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
    signal?.removeEventListener("abort", cancel);
  }
  if (!response.ok || data === null)
    throw new RequestError(
      data?.code || "SERVICE_UNAVAILABLE",
      data?.message || "EDEN is unavailable. Try again.",
    );
  return data as T;
}

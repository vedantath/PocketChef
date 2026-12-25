const OFFLINE = "Can't reach the server. Check your connection and try again.";

export const errorMessage = (error: unknown) => {
  const message = (error as { message?: unknown } | null)?.message;
  if (typeof message !== 'string' || !message) return 'Something went wrong. Please try again.';
  return /network request failed|failed to fetch|fetch failed|load failed|networkerror/i.test(message) ? OFFLINE : message;
};

/** Reads the message our Edge Function sends with a failed request. */
export async function functionErrorMessage(error: unknown) {
  const { name, context } = (error ?? {}) as { name?: string; context?: Response };
  if (name === 'FunctionsFetchError') return OFFLINE;

  const body = await context?.json?.().catch(() => null);
  if (typeof body?.error === 'string') return body.error;
  if (context?.status === 401) return 'Your session has expired. Please log in again.';
  return 'Something went wrong. Please try again.';
}

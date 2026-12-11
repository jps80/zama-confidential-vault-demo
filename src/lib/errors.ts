// The SDK wraps failures with the underlying error in `cause` (RPC revert, relayer response).
// Show that chain so the reason is visible, not just a generic message.
export function describeError(error: unknown, fallback: string): string {
  const messages: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current !== undefined && current !== null; depth++) {
    const message =
      current instanceof Error
        ? ((current as { shortMessage?: string }).shortMessage ?? current.message)
        : typeof current === "string"
          ? current
          : JSON.stringify(current);
    if (message && !messages.includes(message)) messages.push(message);
    current = current instanceof Error ? current.cause : undefined;
  }
  return messages.length > 0 ? messages.join(" — ") : fallback;
}

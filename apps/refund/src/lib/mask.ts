// Render-time account masking. Never render the full account number in the UI.
export function maskAccount(accountNumber: string): string {
  const last4 = (accountNumber ?? "").replace(/\s+/g, "").slice(-4);
  return `•••• ${last4}`;
}

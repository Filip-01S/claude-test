/**
 * Encryption hooks for rows on their way to and from the database. With
 * end-to-end encryption off these pass rows straight through; see e2e.ts.
 */
export async function encryptRow(_table: string, row: Record<string, unknown>): Promise<Record<string, unknown>> {
  return row;
}
export async function decryptRow(_table: string, row: Record<string, unknown>): Promise<Record<string, unknown>> {
  return row;
}

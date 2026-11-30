/**
 * The DATABASE_URL with its SSL mode made explicit.
 *
 * pg currently treats `sslmode=prefer|require|verify-ca` as `verify-full` and
 * warns that the next major version will switch them to weaker libpq
 * semantics. Rewriting them to `verify-full` keeps today's behaviour (full
 * certificate verification), silences the warning, and protects against the
 * silent downgrade when pg is upgraded.
 */
export function databaseUrl(url: string | undefined = process.env.DATABASE_URL): string | undefined {
  if (!url) return url;
  return url.replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/i, "$1verify-full");
}

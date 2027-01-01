export const TEST_NAME_REGEX = /^\s*test(?:\s+|[_:\-]+|$)/i;

export function isTestLeadName(name: string | null | undefined): boolean {
  return TEST_NAME_REGEX.test(String(name ?? ""));
}

export function buildTestRef(prefix = "TEST"): string {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(2, 12);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "X");
  return `${prefix}-${stamp}-${rand}`;
}

export type DiffLine = {
  type: 'unchanged' | 'removed' | 'added';
  text: string;
};

const MAX_LCS_CELLS = 250_000;

/**
 * Computes a line-by-line diff between two strings using LCS,
 * falling back to a simple removed/added block for very large inputs.
 */
export function computeLineDiff(before: string, after: string): DiffLine[] {
  const normalizedBefore = before.replace(/\r\n/g, '\n');
  const normalizedAfter = after.replace(/\r\n/g, '\n');

  if (!normalizedBefore && !normalizedAfter) {
    return [];
  }

  if (!normalizedBefore) {
    return normalizedAfter.split('\n').map((text) => ({ type: 'added', text }));
  }

  if (!normalizedAfter) {
    return normalizedBefore
      .split('\n')
      .map((text) => ({ type: 'removed', text }));
  }

  const beforeLines = normalizedBefore.split('\n');
  const afterLines = normalizedAfter.split('\n');
  const m = beforeLines.length;
  const n = afterLines.length;

  if (m * n > MAX_LCS_CELLS) {
    return [
      ...beforeLines.map((text) => ({ type: 'removed' as const, text })),
      ...afterLines.map((text) => ({ type: 'added' as const, text })),
    ];
  }

  const cols = n + 1;
  const dp = new Int32Array((m + 1) * cols);

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (beforeLines[i] === afterLines[j]) {
        dp[i * cols + j] = dp[(i + 1) * cols + (j + 1)] + 1;
      } else {
        const skipBefore = dp[(i + 1) * cols + j];
        const skipAfter = dp[i * cols + (j + 1)];
        dp[i * cols + j] = skipBefore >= skipAfter ? skipBefore : skipAfter;
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (beforeLines[i] === afterLines[j]) {
      result.push({ type: 'unchanged', text: beforeLines[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
      result.push({ type: 'removed', text: beforeLines[i] });
      i++;
    } else {
      result.push({ type: 'added', text: afterLines[j] });
      j++;
    }
  }

  while (i < m) {
    result.push({ type: 'removed', text: beforeLines[i] });
    i++;
  }

  while (j < n) {
    result.push({ type: 'added', text: afterLines[j] });
    j++;
  }

  return result;
}

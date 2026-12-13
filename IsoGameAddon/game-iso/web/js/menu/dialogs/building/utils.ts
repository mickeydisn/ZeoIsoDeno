// ============================================================================
// SYNTAX HIGHLIGHT
// ============================================================================

export function syntaxHighlightJson(json: string): string {
  return json.replace(
    /("(?:[^"\\]|\\.)*")\s*:/g,
    '<span style="color:#7cf;">$1</span>:',
  ).replace(
    /:\s*("(?:[^"\\]|\\.)*")/g,
    ': <span style="color:#afa;">$1</span>',
  ).replace(
    /:\s*(\d+(?:\.\d+)?)/g,
    ': <span style="color:#faa;">$1</span>',
  ).replace(
    /:\s*(true|false|null)/g,
    ': <span style="color:#aaf;">$1</span>',
  );
}

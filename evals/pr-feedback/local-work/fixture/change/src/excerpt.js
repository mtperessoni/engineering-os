export function excerpt(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max + 1).trimEnd() + '…';
}

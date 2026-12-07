// A damaged or missing date shows a clear text instead of "Invalid Date".
export function formatDate(value: string) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
}

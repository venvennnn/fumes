export function readingAge(fetchedAt: number, now: number): string {
  const elapsed = Math.max(0, now - fetchedAt);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) {
    return "Read just now";
  }
  if (minutes === 1) {
    return "Read 1 min ago";
  }
  if (minutes < 60) {
    return `Read ${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours === 1) {
    return "Read 1 hour ago";
  }
  if (hours < 24) {
    return `Read ${hours} hours ago`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? "Read 1 day ago" : `Read ${days} days ago`;
}

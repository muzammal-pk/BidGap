export function shareSlug(project: string, revision: number): string {
  const words = project
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);
  const base = words.join("-").slice(0, 40) || "job";
  return `${base}-rev-${revision}`;
}

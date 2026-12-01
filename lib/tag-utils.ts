import { createHash } from "node:crypto";

export function normalizeTagName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function createTagSlug(normalizedName: string): string {
  const slugBase =
    normalizedName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "tag";
  const suffix = createHash("sha256")
    .update(normalizedName)
    .digest("hex")
    .slice(0, 12);

  return `${slugBase}-${suffix}`;
}

import type { Prisma } from "@prisma/client";

/**
 * Links tags to a document, matching existing tags case-insensitively.
 *
 * `Tag` is unique on `(companyId, name)`, which is case-sensitive in Postgres,
 * so "TVA" and "tva" used to become two different tags. Matching
 * case-insensitively keeps the display name of the first tag created while
 * preventing near-duplicates.
 */
export async function upsertTags(
  tx: Prisma.TransactionClient,
  companyId: string,
  documentId: string,
  names: readonly string[]
): Promise<void> {
  const seen = new Set<string>();

  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;

    const dedupeKey = name.toLocaleLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const existing = await tx.tag.findFirst({
      where: { companyId, name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });

    const tag =
      existing ??
      (await tx.tag.create({
        data: { companyId, name },
        select: { id: true },
      }));

    await tx.documentTag.create({
      data: { documentId, tagId: tag.id },
    });
  }
}

import 'server-only';
import { prisma } from '@/lib/db/prisma';
import { notFound } from '@/lib/http/errors';
import { evaluatePaperAccess } from '@/lib/content/rights';

/**
 * Offline study packs (Offline spec section 5).
 *
 * A pack is a manifest of resources a student can keep on their device. The
 * rights gate runs when the manifest is built, so a pack can never carry a
 * paper the project is not permitted to distribute — and a paper withdrawn
 * later simply stops appearing in newly issued manifests.
 */

export interface PackManifestItem {
  id: string;
  itemType: string;
  label: string;
  sizeBytes: number;
  /** Where the client fetches this item; null when it is metadata-only. */
  url: string | null;
  paperId: string | null;
}

export interface PackManifest {
  packId: string;
  slug: string;
  title: string;
  version: number;
  generatedAt: string;
  items: PackManifestItem[];
  totalSizeBytes: number;
  /** Items dropped because rights or publication state no longer allow them. */
  excludedCount: number;
}

export async function listOfflinePacks() {
  const packs = await prisma.offlinePack.findMany({
    where: { status: 'AVAILABLE' },
    orderBy: { title: 'asc' },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      version: true,
      exam: { select: { name: true, examType: true } },
      subject: { select: { name: true, slug: true } },
      items: { select: { sizeBytes: true } },
    },
  });

  return packs.map((pack) => ({
    id: pack.id,
    slug: pack.slug,
    title: pack.title,
    description: pack.description,
    version: pack.version,
    exam: pack.exam,
    subject: pack.subject,
    itemCount: pack.items.length,
    estimatedSizeBytes: pack.items.reduce((sum, item) => sum + item.sizeBytes, 0),
  }));
}

export async function buildPackManifest(packId: string): Promise<PackManifest> {
  const pack = await prisma.offlinePack.findFirst({
    where: { id: packId, status: 'AVAILABLE' },
    select: {
      id: true,
      slug: true,
      title: true,
      version: true,
      items: {
        select: {
          id: true,
          itemType: true,
          label: true,
          sizeBytes: true,
          paperId: true,
          paper: {
            select: {
              id: true,
              publicationStatus: true,
              verificationStatus: true,
              rightsStatus: true,
              distributionMode: true,
            },
          },
        },
      },
    },
  });

  if (!pack) throw notFound('That study pack is not available.');

  const items: PackManifestItem[] = [];
  let excludedCount = 0;

  for (const item of pack.items) {
    if (item.paper) {
      const access = evaluatePaperAccess(item.paper);

      // A paper file may only be packaged when downloading is permitted.
      if (item.itemType === 'PAPER_FILE' && !access.canDownload) {
        excludedCount += 1;
        continue;
      }
      // Metadata may be packaged whenever the paper is publicly listable.
      if (item.itemType === 'PAPER_METADATA' && !access.listable) {
        excludedCount += 1;
        continue;
      }
    }

    items.push({
      id: item.id,
      itemType: item.itemType,
      label: item.label,
      sizeBytes: item.sizeBytes,
      paperId: item.paperId,
      url:
        item.itemType === 'PAPER_METADATA' && item.paperId
          ? `/api/papers/${item.paperId}`
          : item.itemType === 'PAPER_FILE' && item.paperId
            ? `/api/papers/${item.paperId}/download`
            : null,
    });
  }

  return {
    packId: pack.id,
    slug: pack.slug,
    title: pack.title,
    version: pack.version,
    generatedAt: new Date().toISOString(),
    items,
    totalSizeBytes: items.reduce((sum, item) => sum + item.sizeBytes, 0),
    excludedCount,
  };
}

export async function recordPackInstall(params: {
  userId: string;
  packId: string;
  packVersion: number;
}) {
  return prisma.offlinePackInstall.upsert({
    where: { userId_packId: { userId: params.userId, packId: params.packId } },
    create: {
      userId: params.userId,
      packId: params.packId,
      packVersion: params.packVersion,
    },
    update: { packVersion: params.packVersion, installedAt: new Date() },
    select: { id: true, packVersion: true, installedAt: true },
  });
}

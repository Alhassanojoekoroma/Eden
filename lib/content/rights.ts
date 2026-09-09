import type {
  DistributionMode,
  PublicationStatus,
  RightsStatus,
  VerificationStatus,
} from '@prisma/client';

/**
 * Content-rights decision engine.
 *
 * This module is the single place that answers "may this student see / download
 * this paper?" (Content Rights Policy sections 4-6). It is pure and
 * synchronous so it can be unit-tested exhaustively, and every API route that
 * touches a paper calls it server-side. Hiding a button in the UI is never the
 * control.
 */

export interface PaperGateState {
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  rightsStatus: RightsStatus;
  distributionMode: DistributionMode;
}

export type AccessLevel = 'NONE' | 'METADATA_ONLY' | 'VIEW' | 'VIEW_AND_DOWNLOAD';

export interface AccessDecision {
  /** May the paper appear in public listings and search results at all? */
  listable: boolean;
  /** May the student open the document in the in-app viewer? */
  canView: boolean;
  /** May the student download the file? */
  canDownload: boolean;
  level: AccessLevel;
  /** Short, honest, student-facing explanation. Safe to render directly. */
  reason: string;
  /** Machine-readable label for UI badges. */
  availability:
    | 'AVAILABLE'
    | 'VIEW_ONLY'
    | 'RIGHTS_PENDING'
    | 'RESTRICTED'
    | 'NOT_PUBLISHED'
    | 'WITHDRAWN';
}

const DENIED_METADATA: Omit<AccessDecision, 'reason' | 'availability'> = {
  listable: false,
  canView: false,
  canDownload: false,
  level: 'NONE',
};

/**
 * Evaluates the publication, verification and rights gates in order.
 *
 * Order matters. A paper must be published AND verified AND rights-cleared
 * before any file access is granted; failing an earlier gate short-circuits, so
 * a rights mistake can never be rescued by a later permissive value.
 */
export function evaluatePaperAccess(paper: PaperGateState): AccessDecision {
  // Gate 1 — publication state.
  if (paper.publicationStatus === 'WITHDRAWN') {
    return {
      ...DENIED_METADATA,
      reason: 'This paper has been withdrawn and is no longer available.',
      availability: 'WITHDRAWN',
    };
  }

  if (paper.publicationStatus !== 'PUBLISHED') {
    return {
      ...DENIED_METADATA,
      reason: 'This paper is still being prepared and is not published yet.',
      availability: 'NOT_PUBLISHED',
    };
  }

  // Gate 2 — content verification. Unverified material is never served as
  // authoritative examination content.
  if (paper.verificationStatus !== 'VERIFIED') {
    return {
      ...DENIED_METADATA,
      reason: 'This paper is awaiting content verification.',
      availability: 'NOT_PUBLISHED',
    };
  }

  // Gate 3 — distribution rights. UNKNOWN, REQUESTED and DENIED never distribute.
  switch (paper.rightsStatus) {
    case 'DENIED':
      return {
        listable: true,
        canView: false,
        canDownload: false,
        level: 'METADATA_ONLY',
        reason:
          'We are not permitted to distribute this paper. Its details are listed for reference only.',
        availability: 'RESTRICTED',
      };

    case 'UNKNOWN':
    case 'REQUESTED':
      return {
        listable: true,
        canView: false,
        canDownload: false,
        level: 'METADATA_ONLY',
        reason:
          'We are still confirming permission to share this paper, so only its details are shown.',
        availability: 'RIGHTS_PENDING',
      };

    case 'AUTHORIZED':
    case 'RESTRICTED':
      break;
  }

  // Gate 4 — the specific permission recorded for this paper.
  switch (paper.distributionMode) {
    case 'VIEW_DOWNLOAD':
      return {
        listable: true,
        canView: true,
        canDownload: true,
        level: 'VIEW_AND_DOWNLOAD',
        reason: 'You can read this paper here or download a copy.',
        availability: 'AVAILABLE',
      };

    case 'VIEW_ONLY':
      return {
        listable: true,
        canView: true,
        canDownload: false,
        level: 'VIEW',
        reason:
          'You can read this paper here. Our permission for it does not cover downloads.',
        availability: 'VIEW_ONLY',
      };

    case 'NONE':
    default:
      return {
        listable: true,
        canView: false,
        canDownload: false,
        level: 'METADATA_ONLY',
        reason:
          'Our permission for this paper does not cover sharing the document. Its details are listed for reference only.',
        availability: 'RESTRICTED',
      };
  }
}

/**
 * Prisma `where` fragment for anything a guest or student may see in a listing.
 * Applied at the database level so unpublished rows never leave the server.
 */
export const PUBLIC_PAPER_FILTER = {
  publicationStatus: 'PUBLISHED',
  verificationStatus: 'VERIFIED',
} as const;

/** True when the paper may be indexed into the RAG corpus as authoritative context. */
export function isIndexableForRetrieval(paper: PaperGateState): boolean {
  return (
    paper.publicationStatus === 'PUBLISHED' &&
    paper.verificationStatus === 'VERIFIED' &&
    (paper.rightsStatus === 'AUTHORIZED' || paper.rightsStatus === 'RESTRICTED') &&
    paper.distributionMode !== 'NONE'
  );
}

export const AVAILABILITY_LABEL: Record<AccessDecision['availability'], string> = {
  AVAILABLE: 'Available',
  VIEW_ONLY: 'View only',
  RIGHTS_PENDING: 'Permission pending',
  RESTRICTED: 'Restricted',
  NOT_PUBLISHED: 'Not published',
  WITHDRAWN: 'Withdrawn',
};

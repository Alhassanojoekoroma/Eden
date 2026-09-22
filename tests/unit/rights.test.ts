import { describe, expect, it } from 'vitest';
import type {
  DistributionMode,
  PublicationStatus,
  RightsStatus,
  VerificationStatus,
} from '@prisma/client';
import {
  evaluatePaperAccess,
  isIndexableForRetrieval,
  type PaperGateState,
} from '@/lib/content/rights';

/**
 * Content-rights gate.
 *
 * This is the most safety-critical pure function in the product: it decides
 * whether a paper may be shown or handed to a student. The suite is exhaustive
 * over the full state space rather than sampling it, because a single wrong
 * combination is a rights breach.
 */

const ALL_PUBLICATION: PublicationStatus[] = ['DRAFT', 'REVIEW', 'PUBLISHED', 'WITHDRAWN'];
const ALL_VERIFICATION: VerificationStatus[] = ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'];
const ALL_RIGHTS: RightsStatus[] = ['UNKNOWN', 'REQUESTED', 'AUTHORIZED', 'RESTRICTED', 'DENIED'];
const ALL_MODES: DistributionMode[] = ['NONE', 'VIEW_ONLY', 'VIEW_DOWNLOAD'];

function* everyState(): Generator<PaperGateState> {
  for (const publicationStatus of ALL_PUBLICATION) {
    for (const verificationStatus of ALL_VERIFICATION) {
      for (const rightsStatus of ALL_RIGHTS) {
        for (const distributionMode of ALL_MODES) {
          yield { publicationStatus, verificationStatus, rightsStatus, distributionMode };
        }
      }
    }
  }
}

describe('evaluatePaperAccess — invariants across every state', () => {
  it('never allows download unless published, verified, rights-cleared and mode allows it', () => {
    for (const state of everyState()) {
      const decision = evaluatePaperAccess(state);
      if (!decision.canDownload) continue;

      expect(state.publicationStatus, JSON.stringify(state)).toBe('PUBLISHED');
      expect(state.verificationStatus, JSON.stringify(state)).toBe('VERIFIED');
      expect(['AUTHORIZED', 'RESTRICTED'], JSON.stringify(state)).toContain(state.rightsStatus);
      expect(state.distributionMode, JSON.stringify(state)).toBe('VIEW_DOWNLOAD');
    }
  });

  it('never allows viewing unless published, verified and rights permit it', () => {
    for (const state of everyState()) {
      const decision = evaluatePaperAccess(state);
      if (!decision.canView) continue;

      expect(state.publicationStatus, JSON.stringify(state)).toBe('PUBLISHED');
      expect(state.verificationStatus, JSON.stringify(state)).toBe('VERIFIED');
      expect(['AUTHORIZED', 'RESTRICTED'], JSON.stringify(state)).toContain(state.rightsStatus);
      expect(['VIEW_ONLY', 'VIEW_DOWNLOAD'], JSON.stringify(state)).toContain(
        state.distributionMode,
      );
    }
  });

  it('never grants download without also granting view', () => {
    for (const state of everyState()) {
      const decision = evaluatePaperAccess(state);
      if (decision.canDownload) {
        expect(decision.canView, JSON.stringify(state)).toBe(true);
      }
    }
  });

  it('blocks every UNKNOWN, REQUESTED and DENIED rights state', () => {
    for (const state of everyState()) {
      if (!['UNKNOWN', 'REQUESTED', 'DENIED'].includes(state.rightsStatus)) continue;
      const decision = evaluatePaperAccess(state);
      expect(decision.canView, JSON.stringify(state)).toBe(false);
      expect(decision.canDownload, JSON.stringify(state)).toBe(false);
    }
  });

  it('blocks everything that is not published', () => {
    for (const state of everyState()) {
      if (state.publicationStatus === 'PUBLISHED') continue;
      const decision = evaluatePaperAccess(state);
      expect(decision.canView, JSON.stringify(state)).toBe(false);
      expect(decision.canDownload, JSON.stringify(state)).toBe(false);
      expect(decision.listable, JSON.stringify(state)).toBe(false);
    }
  });

  it('blocks everything that is not verified', () => {
    for (const state of everyState()) {
      if (state.verificationStatus === 'VERIFIED') continue;
      const decision = evaluatePaperAccess(state);
      expect(decision.canView, JSON.stringify(state)).toBe(false);
      expect(decision.canDownload, JSON.stringify(state)).toBe(false);
    }
  });

  it('always returns a non-empty student-facing reason', () => {
    for (const state of everyState()) {
      const decision = evaluatePaperAccess(state);
      expect(decision.reason.length, JSON.stringify(state)).toBeGreaterThan(10);
    }
  });
});

describe('evaluatePaperAccess — specific cases from the test plan', () => {
  it('E2E-04: an authorised, downloadable paper is fully available', () => {
    const decision = evaluatePaperAccess({
      publicationStatus: 'PUBLISHED',
      verificationStatus: 'VERIFIED',
      rightsStatus: 'AUTHORIZED',
      distributionMode: 'VIEW_DOWNLOAD',
    });
    expect(decision).toMatchObject({
      canView: true,
      canDownload: true,
      availability: 'AVAILABLE',
      level: 'VIEW_AND_DOWNLOAD',
    });
  });

  it('E2E-05: a view-only paper can be read but not downloaded', () => {
    const decision = evaluatePaperAccess({
      publicationStatus: 'PUBLISHED',
      verificationStatus: 'VERIFIED',
      rightsStatus: 'AUTHORIZED',
      distributionMode: 'VIEW_ONLY',
    });
    expect(decision.canView).toBe(true);
    expect(decision.canDownload).toBe(false);
    expect(decision.availability).toBe('VIEW_ONLY');
  });

  it('a withdrawn paper is not listable, whatever its rights say', () => {
    const decision = evaluatePaperAccess({
      publicationStatus: 'WITHDRAWN',
      verificationStatus: 'VERIFIED',
      rightsStatus: 'AUTHORIZED',
      distributionMode: 'VIEW_DOWNLOAD',
    });
    expect(decision.listable).toBe(false);
    expect(decision.canView).toBe(false);
    expect(decision.availability).toBe('WITHDRAWN');
  });

  it('a rights-pending paper stays listed so students know it exists', () => {
    const decision = evaluatePaperAccess({
      publicationStatus: 'PUBLISHED',
      verificationStatus: 'VERIFIED',
      rightsStatus: 'REQUESTED',
      distributionMode: 'NONE',
    });
    expect(decision.listable).toBe(true);
    expect(decision.canView).toBe(false);
    expect(decision.availability).toBe('RIGHTS_PENDING');
  });

  it('a permissive distribution mode cannot rescue a denied rights status', () => {
    const decision = evaluatePaperAccess({
      publicationStatus: 'PUBLISHED',
      verificationStatus: 'VERIFIED',
      rightsStatus: 'DENIED',
      distributionMode: 'VIEW_DOWNLOAD',
    });
    expect(decision.canView).toBe(false);
    expect(decision.canDownload).toBe(false);
  });
});

describe('isIndexableForRetrieval', () => {
  it('only indexes published, verified, rights-cleared, distributable content', () => {
    for (const state of everyState()) {
      if (!isIndexableForRetrieval(state)) continue;
      expect(state.publicationStatus).toBe('PUBLISHED');
      expect(state.verificationStatus).toBe('VERIFIED');
      expect(['AUTHORIZED', 'RESTRICTED']).toContain(state.rightsStatus);
      expect(state.distributionMode).not.toBe('NONE');
    }
  });

  it('refuses to index anything a student could not view', () => {
    for (const state of everyState()) {
      if (!isIndexableForRetrieval(state)) continue;
      expect(evaluatePaperAccess(state).canView, JSON.stringify(state)).toBe(true);
    }
  });
});

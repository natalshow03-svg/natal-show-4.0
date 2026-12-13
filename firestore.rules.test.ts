/**
 * Payload-First Security Test Suite for Natal Show 2026 Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */
import assert from 'node:assert/strict';

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Quiz Impersonation (Different UID submits for Alice)',
    collectionPath: 'quizResponses/q01_1700_alice',
    operation: 'create',
    auth: { uid: 'uid_attacker', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'uid_attacker',
      questionId: 'q01_1700',
      participantId: 'alice',
      participantName: 'Alice',
      answerIndex: 0,
      createdAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Double Claim (Already locked UID tries claiming Bob)',
    collectionPath: 'quizClaims/bob',
    operation: 'create',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: {
      uid: 'uid_alice',
      participantId: 'bob',
      participantName: 'Bob',
      accessCode: 'BOB999',
      claimedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'PIN Brute-Force Read by non-admin',
    collectionPath: 'quizPins/alice',
    operation: 'get',
    auth: { uid: 'uid_attacker', email: 'attacker@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unpaired Claim without atomic quizUserLocks write',
    collectionPath: 'quizClaims/bob',
    operation: 'create',
    auth: { uid: 'uid_bob', email: 'bob@example.com', email_verified: true },
    payload: {
      uid: 'uid_bob',
      participantId: 'bob',
      participantName: 'Bob',
      accessCode: 'BOB999',
      claimedAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Late Quiz Answer after deadline',
    collectionPath: 'quizResponses/q01_1700_alice',
    operation: 'create',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: {
      uid: 'uid_alice',
      questionId: 'q01_1700',
      participantId: 'alice',
      participantName: 'Alice',
      answerIndex: 1,
      createdAt: 'AFTER_DEADLINE',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Out-of-Range Answer Index',
    collectionPath: 'quizResponses/q01_1700_alice',
    operation: 'create',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: {
      uid: 'uid_alice',
      questionId: 'q01_1700',
      participantId: 'alice',
      participantName: 'Alice',
      answerIndex: 7,
      createdAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Field Injection on Quiz Response',
    collectionPath: 'quizResponses/q01_1700_alice',
    operation: 'create',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: {
      uid: 'uid_alice',
      questionId: 'q01_1700',
      participantId: 'alice',
      participantName: 'Alice',
      answerIndex: 0,
      points: 999,
      createdAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Admin Privilege Escalation on /admins/{uid}',
    collectionPath: 'admins/uid_attacker',
    operation: 'create',
    auth: { uid: 'uid_attacker', email: 'attacker@example.com', email_verified: true },
    payload: { active: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Spoofed Unverified Email Admin Attack',
    collectionPath: 'scores/fake_score_1',
    operation: 'create',
    auth: { uid: 'uid_spoof', email: 'natalshow03@gmail.com', email_verified: false },
    payload: {
      attraction: 'karaoke',
      participantId: 'alice',
      participantName: 'Alice',
      points: 500,
      confirmed: true,
      createdAt: 'SERVER_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Private Answer Key Leak Attempt',
    collectionPath: 'private/quiz-current',
    operation: 'get',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized Document ID Poisoning',
    collectionPath: `quizResponses/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: { answerIndex: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Quiz Response Tampering via Update',
    collectionPath: 'quizResponses/q01_1700_alice',
    operation: 'update',
    auth: { uid: 'uid_alice', email: 'alice@example.com', email_verified: true },
    payload: { answerIndex: 2 },
    expected: 'PERMISSION_DENIED',
  },
];

assert.equal(DIRTY_DOZEN_CASES.length, 12, 'All 12 Dirty Dozen cases must be defined.');

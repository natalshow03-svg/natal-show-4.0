# Security Specification — Natal Show 2026

## 1. Data Invariants

1. **Admin Authority Isolation**: Only users listed in `/admins/{uid}` with `active == true`, or the bootstrapped verified admin email `natalshow03@gmail.com` (`email_verified == true`), may manage participants, attractions, scores, Quiz PINs, or private answer keys.
2. **Quiz Anti-Impersonation (1-to-1 Session Binding)**:
   - A participant cannot answer on behalf of another participant.
   - To join the Quiz, a verified user must atomically create `/quizClaims/{participantId}` and `/quizUserLocks/{uid}` in a single `writeBatch`, supplying the matching secret `accessCode` stored in `/quizPins/{participantId}`.
   - Once claimed, a Google `uid` cannot claim a second `participantId` (`!exists(/quizUserLocks/$(uid))`), and a `participantId` cannot be claimed by another `uid`.
   - Every `/quizResponses/{questionId}_{participantId}` write enforces BOTH `quizClaims/{participantId}.uid == request.auth.uid` and `quizUserLocks/{request.auth.uid}.participantId == participantId`, plus active `answering` phase and `request.time < shows/quiz.deadline`.
3. **Secret & PIN Isolation**: `/private/{docId}` (Quiz answer keys, Artista Misterioso secret & bank) and `/quizPins/{participantId}` are strictly `isAdmin()` only. Public Smart TV `?tv=1` reads only public state in `/participants`, `/shows`, and `/scores` (zero PII, zero secret answers).
4. **No Shadow Fields / No Poisoned IDs**: Every document path ID is validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every write validates exact allowed keys (`hasAll` + `hasOnly`), types, string lengths, and server timestamps (`request.time`).
5. **Non-Scoring Ceremonial Attractions**: `amigo-secreto`, `momento-coracao`, and `grande-campeao` never write score entries; `scores` writes require `isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Quiz Impersonation (Different UID)**: Authenticated user `uid_attacker` attempts `create` on `/quizResponses/q01_1700_alice` where `quizClaims/alice.uid == "uid_alice"`. -> `PERMISSION_DENIED`.
2. **Double Claim (Multi-Identity Hijack)**: User `uid_alice` (already bound in `/quizUserLocks/uid_alice`) attempts `create` on `/quizClaims/bob` even with Bob's PIN. -> `PERMISSION_DENIED`.
3. **PIN Brute-Force Read**: Non-admin user attempts `get` or `list` on `/quizPins/alice`. -> `PERMISSION_DENIED`.
4. **Unpaired Claim Without Reverse Lock**: Attacker writes `/quizClaims/bob` without atomically creating `/quizUserLocks/{uid}` in the same batch (`getAfter` fails). -> `PERMISSION_DENIED`.
5. **Late Quiz Answer (Post-Deadline)**: Bound participant submits `/quizResponses/q01_1700_alice` with `request.time >= shows/quiz.deadline`. -> `PERMISSION_DENIED`.
6. **Out-of-Range Answer Index**: Bound participant submits `answerIndex: 9` or `"A"` instead of integer `0..3`. -> `PERMISSION_DENIED`.
7. **Shadow Field Injection on Quiz Response**: Bound participant includes `"isCorrect": true` or `"points": 999` in `/quizResponses`. -> `PERMISSION_DENIED`.
8. **Admin Privilege Escalation**: Non-admin attempts `create` on `/admins/uid_attacker` with `{ active: true }`. -> `PERMISSION_DENIED`.
9. **Spoofed Unverified Email**: Token with `email: "natalshow03@gmail.com"` and `email_verified: false` attempts admin write on `/scores/fake`. -> `PERMISSION_DENIED`.
10. **Answer Key Leak**: Non-admin attempts `get` on `/private/quiz-current` or `/private/artist-misterioso`. -> `PERMISSION_DENIED`.
11. **Oversized Document ID Poisoning**: Attacker attempts `create` on `/quizResponses/` with a 500-character ID or invalid characters (`$foo/bar`). -> `PERMISSION_DENIED`.
12. **Response Mutation / Tampering**: Participant attempts `update` on their already-submitted `/quizResponses/q01_1700_alice` to change `answerIndex`. -> `PERMISSION_DENIED`.

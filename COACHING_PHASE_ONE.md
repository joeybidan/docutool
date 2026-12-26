# Coaching Phase 1 (preview only)

- /coaching: separate authentication session; backend disabled until configured.
- /coaching-preview: public fictional-data prototype; saves are in memory only. Do not enter real employee data.
- Existing Admin > Leaders Roster: owner-only server authorization; direct account creation, no invitations, unique temporary passwords, forced setup, edit, reset and revoke.
- Apply migration only to an approved test project first. Configure server-only COACHING_OWNER_USER_ID (existing owner's verified Auth UUID), COACHING_SUPABASE_SECRET_KEY, COACHING_ENABLED=true, SUPABASE_URL and existing publishable key. Never expose secret via VITE_ variables. Preview backend requires COACHING_ALLOW_TEST_BACKEND=true and separate test credentials. Leave disabled on production until reviewed.
- Disable public signup if compatible with existing project. Confirm owner, test accounts, password policy, revocation, and recovery. This phase does not persist coaching entries or import real employees, and the library is a generic summary. Phase 2 must add record/assignment policies using live roster status, audit trail, transactional saves and approved data import. Validate old-token revocation after password changes, email changes, and resets before enabling production. The current public prototype gate is not authorization.

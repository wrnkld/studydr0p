# Architecture rules
- Example studies render the existing participant and results components with seeded data, so examples and real studies cannot diverge.
- Researcher and example pages share the AppShell top navigation (no sidebar); public participant links bypass it to preserve the standalone participant experience.
- Entry and legacy Home routes open Studies; always-visible examples lead it, and legal pages remain public so the app needs no separate dashboard.
- Typography is defined in the root Tailwind font-size scale, not extended from defaults; legacy size names map to shared steps to prevent extra sizes.
- NewStudyMenu is the shared study-type picker; creation remains in NewStudy and is guarded against repeated inserts.
- The named profile menu owns sign-out and account deletion; no separate account dashboard is required.
- Payment code stays dormant and results/export never depend on payment status, preserving Stripe for future use without charging users.

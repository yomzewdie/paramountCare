import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
	test: {
		setupFiles: ['./test/setup.ts'],
		// End-to-end tests here register applicants (PBKDF2 hashing) and
		// submit full packets (I-9/W-4 PDF generation). Alone they take under
		// 1s, but with every test file running in parallel on a 4-vCPU CI
		// runner the slowest land around Vitest's 5s default and time out
		// intermittently. 10s is headroom for that contention, not a fix for a
		// hang; tests that need more still set their own per-test timeout.
		testTimeout: 10_000,
		// test/node/** runs under vitest.config.node.mts's plain-Node project
		// instead (see that file's own doc comment for why) — excluded here so
		// it is never picked up by the default include glob and run under the
		// Workers pool by mistake. Vitest's own default exclude list is
		// repeated explicitly alongside it, since supplying `exclude` at all
		// replaces (not merges with) that default.
		exclude: [
			'**/node_modules/**', '**/dist/**', '**/cypress/**',
			'**/.{idea,git,cache,output,temp}/**',
			'**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build}.config.*',
			'test/node/**',
		],
		poolOptions: {
			workers: {
				wrangler: { configPath: "./wrangler.jsonc" },
				// Deterministic, fixed test-only values for the secret bindings
				// (worker/src/env.ts) that .dev.vars supplies in real dev/prod —
				// deliberately NOT read from .dev.vars, so the test suite is fully
				// self-contained and behaves identically with or without a local
				// .dev.vars file (CI never has one). These are not real secrets:
				// nothing here is used against production, and rotating them
				// requires no coordination with any real deployment.
				miniflare: {
					// No test ever reaches the real network. Anything a test does
					// not mock itself (fetchMock, which takes precedence) ends up
					// here: Resend gets a canned success, so no real email is ever
					// attempted, and every other host is refused outright.
					outboundService: (request: Request) => {
						if (new URL(request.url).hostname === 'api.resend.com') {
							return Response.json({ id: 'test-email-not-sent' });
						}
						return new Response('Outbound network access is blocked in tests.', { status: 503 });
					},
					bindings: {
						ENVIRONMENT: 'test',
						// The suites exercise PCS Forms switched ON (the deployed default is off —
						// wrangler.jsonc); pcsFormsActivation.spec.ts runs the app with it off.
						PCS_FORMS_ENABLED: 'true',
						// Only the synthetic test form (registry testOnly, active only in this
						// environment): no PCS source PDF is needed in Git or in CI. The real
						// sources are checked locally — docs/FORMS_SOURCE_MANAGEMENT.md.
						PCS_FORMS_ACTIVE_FORMS: 'synthetic_read_sign',
						ADMIN_JWT_SECRET: 'test-only-jwt-signing-secret-not-for-production-use',
						// Deliberately a different string from ADMIN_JWT_SECRET above (not
						// reused) — same domain-separation reasoning as production, see
						// worker/src/env.ts.
						EMAIL_VERIFICATION_SECRET: 'test-only-email-verification-hmac-secret-not-for-production-use',
						// Deliberately a different string from both secrets above — same
						// domain-separation reasoning, see worker/src/env.ts and
						// services/inviteCode.ts.
						INVITE_CODE_SECRET: 'test-only-invite-code-hmac-secret-not-for-production-use',
						RESEND_API_KEY: 'test-only-placeholder-resend-key',
						ADMIN_NOTIFICATION_EMAIL: 'admin-notifications-test@example.com',
					},
				},
			},
		},
	},
});

# Target provider architecture

Owner direction: GitHub, Cloudflare. Vercel is not a target dependency.

## Responsibilities

- GitHub: canonical source, protected review, CI, exact-head release provenance.
- Cloudflare: public web entry, educational demo hosting and edge request controls.
- Cloudflare D1: persistence for identity-adjacent and isolated educational
  records, via the repo's existing D1 binding (DB), subject to explicit consent
  and tested authorization.

## Migration gates

The current Python service uses ThreadingHTTPServer; it is not directly a Workers
fetch handler. Evaluate a Workers-compatible request adapter and dependencies
before selecting a deployment method. Containers are a possible compatibility
route but require a paid plan; no provisioning or billing is authorized here.

1. Bind the intended Cloudflare projects; do not guess IDs or credentials.
2. Preserve the welcome, health, educational lab, and documented read-only boundaries
   in a preview. Keep financial execution, wallet connection, funding, signing and
   live-money capability disabled.
3. Verify identity, isolation, resource limits, accessibility and exact-head CI.
4. Prove the new public runtime against the approved commit before DNS cutover.
5. Retire Vercel deployment dependencies only after parity, rollback and owner review.

Do not copy provider secrets into source or client bundles. Do not treat a landing
page as authentication. Do not claim the migration has been deployed from this
document. Existing provider configuration remains unchanged pending migration proof.

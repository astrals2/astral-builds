# Security

Report a problem through the contact page, marked as security. Do not open a public issue.

| Risk | Defence |
|---|---|
| Stolen database | scrypt password hashes; session tokens stored only as hashes |
| Reading or changing other people's data | Row level security in the database, plus checks in code |
| Forged requests | Server actions check the origin; JSON endpoints that write check it too; cookies are `HttpOnly`, `SameSite=Lax`, `Secure` in production |
| Script injection | User text never becomes raw HTML (the only inline scripts are the theme switch and escaped structured data); a small Markdown reader produces elements and accepts only safe links; a content security policy |
| Brute force and spam | Limits per address and per account, shared across instances in Postgres |
| Open redirect | `safeNext` keeps `next` on this site |
| Hostile sources | Host allowlist, size limits, schema, human review. Source text is never instructions |
| Invented results | The server recalculates every saved build |
| Abuse by staff | Role checks in each action; an audit log |

Secrets live only in environment variables without the `NEXT_PUBLIC_` prefix. The only public one is the site address.

## Privacy

No third-party analytics, advertising or cookies beyond sign-in and the chosen language. Page counts are daily totals with no visitor identifier. Rate limits use salted hashes of the address. People can export and delete their account in settings.

## Known limits

- Scripts allow `unsafe-inline`, because cached pages cannot carry a nonce.
- Rate limits trust `x-real-ip` and `x-forwarded-for`. Run behind a proxy that overwrites them, as Vercel does. Anywhere else, configure this first or a visitor can choose their own address.
- Email addresses are not verified, and there is no password reset, because no email service is configured.
- No second factor.
- Privacy and terms pages need the operator's legal name and a lawyer's review.

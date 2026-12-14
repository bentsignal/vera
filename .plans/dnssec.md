# DNSSEC for vera.chat (deferred)

Shawn deferred this on December 13, 2026: DNS stays on Vercel, and the
app's two-resolver check (Cloudflare and Google must agree) is the
protection for now. It is not a release step. Pick it up only when Shawn
asks.

The app now looks up every server's `_pds` record with two DNS resolvers
(Cloudflare and Google) and believes it only when they agree. That works
today: both return the same vera.chat record. DNSSEC would also make
those answers signed (`"AD":true`); right now they're unsigned
(`"AD":false`).

vera.chat's DNS is on Vercel (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`),
and Vercel doesn't support DNSSEC on its nameservers, with no timeline
(Vercel staff, January and April 2026:
https://community.vercel.com/t/enabling-dnssec-for-domains-purchased-through-vercel/32427/8).
Turning it on means moving vera.chat's DNS to a provider that signs zones
(such as Cloudflare or bunny.net), then adding the DS record at the
registrar. Don't move DNS or change any records without Shawn's go-ahead.

**Check that nothing changed** (both still agree, still unsigned):

```sh
curl -s "https://dns.google/resolve?name=_pds.vera.chat&type=TXT"
curl -s -H 'accept: application/dns-json' \
  "https://cloudflare-dns.com/dns-query?name=_pds.vera.chat&type=TXT"
```

**If Shawn approves a move:** copy every vera.chat record from Vercel to
the new provider first, turn on DNSSEC there, switch the nameservers at
the registrar, add the DS record, and verify both commands above show
`"AD":true` and the same `_pds` record. Then sign in to Vera on a phone
and open a conversation: it still loads.


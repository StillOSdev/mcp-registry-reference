# MCP Registry — joint reference snapshot, 2026-09-23T07:10:03.887Z

[![verify](https://github.com/StillOSdev/mcp-registry-reference/actions/workflows/verify.yml/badge.svg)](https://github.com/StillOSdev/mcp-registry-reference/actions/workflows/verify.yml)

An immutable observation of the Official MCP Registry, published so that two
independently written sweeps can be compared **at the same observation point**
instead of across time.

It exists because of a specific problem. Two implementations — this one and
[MCPShip](https://mcpship.heaviside-solutions.com/en) — converged on the same
denominator definition but could not compare counts, because the live Registry
moved between runs. MCPShip measured the Registry gain **+3 canonical names in
17 minutes** between two structurally complete sweeps, which settles the point
on its own: exact equality between two live sweeps cannot be the completeness
test. A fixed artifact can be.

## The denominator

- Official MCP Registry list endpoint, `version=latest`, page size 100
- identity is the canonical `server.name`
- no runtime or liveness filter
- Registry `status` / `deprecated` are treated as Registry metadata, never as availability
- the cursor walk must end through natural exhaustion (absent `nextCursor`),
  not a cap and not a page error
- a producer's own `complete` / `truncated` flag is supporting evidence, never the definition

## What is in it

| | |
|---|---|
| captured_at | `2026-09-23T07:10:03.887Z` |
| sweep pages | 351, ended on an absent cursor |
| raw rows | 35,023 |
| unique canonical names | 35,023 (0 duplicates) |
| status | 34,656 active · 367 deprecated |
| rows not `is_latest` | 0 |
| rows without a definition fingerprint | 0 |
| sha256 (json) | `c8138237949f50eb6febd2d0753c477804f68a018e3e3c5950a6d578e786664f` |
| sha256 (json.gz) | `992dea0abbd5d5c1108512c111157ce721c5fe5a91084176bf4ad01d82dbe872` |

## Verify it yourself

Node >= 18, standard library only. No network, no account, nothing to install.

```
git clone … && cd mcp-registry-reference
node verify.cjs                      # 17/17 — checks the committed .gz and the JSON inside it
```

Only the `.gz` is committed (6.1 MB). The uncompressed JSON is **not in the repo** —
it is attached to the release. `verify.cjs` accepts either form and checks the
digest for whichever one you hand it, so neither path is privileged. To check the
uncompressed form, produce it locally or fetch the release asset first:

```
gunzip -k artifacts/census-2026-09-23T07-10-03-887Z.json.gz
node verify.cjs artifacts/census-2026-09-23T07-10-03-887Z.json    # 15/15
```

It recomputes every figure above from the bytes and compares them to
`MANIFEST.json`, exiting non-zero on any disagreement. Drop a single row from the
file and 5 of the 15 checks go red, exit 1 — that case is run as a known-answer
test, because a checker nobody has watched fail is indistinguishable from one
that always passes. Two defects in this repo were caught that way before
publication: a stale `.gz` byte count in the manifest, and a test whose exit code
was being read through a pipe.

## Caveats, stated rather than discovered

- **The `truncated: false` field in this snapshot is not the completeness
  evidence and should not be treated as it.** It was written by the same code
  path that, four days earlier, reported a 300-row sweep as complete against a
  33,489-row population. The evidence is the 351-page cursor walk terminating on
  an absent `nextCursor`, which is independent of the flag. This snapshot also
  predates the `stop_reason` field and does not carry one.
- `unique_canonical_names == raw_rows`, so the dedupe key does not move this
  number. Any gap against another implementation is a **sweep** difference, not
  a **keying** difference.
- Every row is `is_latest: true`. That follows from sweeping `version=latest`
  and says nothing about the Registry's wider version population.
- `active` is not liveness. The publisher of this snapshot had a Registry entry
  reading `active` and `isLatest` while sitting four versions behind npm — which
  is the defect MCPShip found and the reason this collaboration exists.
- `gzip -9 -n` is required to reproduce the `.gz` digest. Without `-n`, gzip
  embeds the source filename and mtime. The JSON digest is the canonical pin.

## Why publish the artifact rather than the number

A population count that one party asserts is worth less than the same count two
independently written sweeps arrive at from the same bytes. If a second
implementation lands on 35,023 the result worth publishing is the convergence,
not the figure. If it lands elsewhere, the mismatch and its reason are worth more
than a quiet reconciliation.

MIT.

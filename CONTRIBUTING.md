# Contributing

Everything lives in [`data/directories.json`](data/directories.json). **Never edit the README tables by hand** - they are generated.

## Adding or correcting a directory

1. Edit `data/directories.json`.
2. Run `node scripts/generate.mjs` (Node 18+, no dependencies).
3. Commit both the JSON and the regenerated `README.md`.

CI runs `node scripts/generate.mjs --check` and fails if the README wasn't regenerated.

## Entry format

```json
{
  "name": "Example Launch",
  "url": "https://example.com/",
  "priceUsd": 19,
  "dr": 68,
  "status": "active",
  "notes": "Free tier with a 3-week queue."
}
```

| Field | Required | Rules |
|-------|----------|-------|
| `name` | yes | As the site spells it |
| `url` | yes | Homepage, `https`, trailing slash if that's canonical. Use `null` only if genuinely unverifiable |
| `priceUsd` | yes | Number, USD, standard/cheapest paid listing. `0` for free. No currency symbol |
| `dr` | yes | Integer Ahrefs Domain Rating, or `null` if you couldn't measure it. **Don't guess** |
| `status` | yes | `active` |
| `freeOption` | no | `true` if there is also a free way to get listed (queue, badge, votes) next to the paid price |
| `notes` | no | Short. Free-tier details, queue length, link policy |

## Bar for inclusion

**Only launch directories are accepted:** sites where founders submit their startup or product and get a listing page with a link back. Apps, AI tools, games and other products are not directories, and requests to add them are closed without review.

This list is a **top 25**, not a catalogue. A directory gets in if it is live, actually lists products, a submission results in a real page with a real link, and its Domain Rating is high enough to rank in the top 25. When a new directory makes the cut, the lowest one drops out.

Directories that don't make it are not listed as rejected. The submission is closed with a short note, and you're welcome to submit again once the site has grown.

Common reasons a submission is closed:

- Dead, parked, or hasn't published a new listing in months
- Listings are `nofollow` **and** the site sends no meaningful referral traffic
- Ad-saturated pages where the listing is buried
- Pay-to-list with no editorial review and an obviously spun link profile
- Won't accept general submissions
- Domain Rating too low for the current top 25

## Prices and DR

Both drift. If you update figures, bump `meta.lastUpdated` in the JSON in the same PR. Please state in the PR where the DR came from (Ahrefs free checker, paid Ahrefs, etc.) - a mixed-source number is worse than an absent one.

To refresh every DR at once, use Ahrefs' free [domain-rating-free](https://docs.ahrefs.com/en/api/reference/public/get-domain-rating-free) endpoint. It needs a free Ahrefs APIv3 key. Put it in `.env` (gitignored) as `AHREFS_API_KEY=...`, never in a commit, then:

```bash
node --env-file=.env scripts/refresh-dr.mjs          # dry run: prints old -> new
node --env-file=.env scripts/refresh-dr.mjs --write  # updates the JSON and meta.lastUpdated
node scripts/generate.mjs
```

The figures are published under the Ahrefs Domain Rating License, which requires the "Domain Rating by Ahrefs" credit. The generator adds it to the README stats block; don't remove it.

## Self-submissions

If you own or work on a directory, you may submit it - **disclose that in the PR description**. It will be held to the same bar as anything else. Undisclosed self-promotion gets closed.

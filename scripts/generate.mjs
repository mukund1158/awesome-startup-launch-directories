#!/usr/bin/env node
/**
 * Regenerates the tables + stats in README.md from data/directories.json.
 *
 * The README is the human-facing artifact, but data/directories.json is the
 * source of truth. Contributors only ever edit the JSON; CI (and this script)
 * keeps the README in sync so the two can never drift.
 *
 * Usage:
 *   node scripts/generate.mjs           # rewrite README.md in place
 *   node scripts/generate.mjs --check   # exit 1 if README is stale (used in CI)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = join(root, 'data', 'directories.json');
const readmePath = join(root, 'README.md');

const { meta, directories } = JSON.parse(readFileSync(dataPath, 'utf8'));

/** Format a USD amount the way the directory itself advertises it. */
const price = (d) => (d.priceUsd === 0 ? 'Free' : `$${d.priceUsd.toFixed(2).replace(/\.00$/, '')}`);

/**
 * "DR per dollar" - a rough cost-efficiency score so you can spend a small
 * budget on the highest-authority placements first. Free listings have no
 * meaningful ratio, so they are marked separately rather than as Infinity.
 */
const value = (d) => {
  if (d.dr == null) return '-';
  if (d.priceUsd === 0) return '∞';
  return (d.dr / d.priceUsd).toFixed(1);
};

/**
 * README links carry UTM tags so directory owners can see this list in their
 * analytics. They are added here, not stored in the dataset: the JSON keeps
 * canonical URLs so the link checker, dofollow audit and duplicate-domain
 * check all work on the real address. URL handles any existing query string.
 */
const UTM = { utm_source: 'awesome-startup-launch-directories', utm_medium: 'referral' };
const tracked = (url) => {
  const u = new URL(url);
  for (const [k, v] of Object.entries(UTM)) u.searchParams.set(k, v);
  return u.toString();
};

const link = (d) => (d.url ? `[${d.name}](${tracked(d.url)})` : d.name);

/**
 * How the directory marks up its outbound link to the listed product.
 * `mixed` carries its ratio because 6/8 nofollowed and 1/8 nofollowed are
 * completely different purchases. Measured by scripts/check-dofollow.mjs.
 */
const linkPolicy = (d) => {
  if (!d.linkPolicy) return '-';
  if (d.linkPolicy === 'mixed') return `mixed (${d.linkPolicySample})`;
  return d.linkPolicy;
};

const byDr = (a, b) => (b.dr ?? -1) - (a.dr ?? -1);

const active = directories.filter((d) => d.status === 'active').sort(byDr);

const row = (d, i) =>
  `| ${i + 1} | ${link(d)} | ${d.dr ?? '-'} | ${price(d)} | ${value(d)} | ${linkPolicy(d)} | ${d.notes ?? ''} |`;

const activeTable = [
  '| # | Directory | DR | Price | DR / $ | Links | Notes |',
  '|---|-----------|---:|------:|-------:|-------|-------|',
  ...active.map(row),
].join('\n');

const paid = active.filter((d) => d.priceUsd > 0);
const free = active.filter((d) => d.priceUsd === 0);
const totalCost = paid.reduce((sum, d) => sum + d.priceUsd, 0);
const highDr = active.filter((d) => (d.dr ?? 0) >= 70);
// Free listings are trivially the cheapest, so this highlights the best paid buy.
const cheapestHighDr = highDr.filter((d) => d.priceUsd > 0).sort((a, b) => a.priceUsd - b.priceUsd)[0];

const measured = active.filter((d) => d.linkPolicy);
const doFollow = measured.filter((d) => d.linkPolicy === 'dofollow');
const noFollow = measured.filter((d) => d.linkPolicy === 'nofollow');

const stats = [
  `- **${active.length}** directories listed (**${free.length}** free, **${paid.length}** paid); **${active.filter((d) => d.priceUsd === 0 || d.freeOption).length}** of them have a free way to get listed`,
  `- **${highDr.length}** of them are **DR 70+**`,
  `- Submitting to every paid listing here costs **$${totalCost.toFixed(2)}** total`,
  cheapestHighDr
    ? `- Cheapest **paid** DR 70+ placement: ${link(cheapestHighDr)} at **${price(cheapestHighDr)}** (DR ${cheapestHighDr.dr})`
    : null,
  `- Outbound link policy measured on **${measured.length}** of them: **${doFollow.length} dofollow**, **${noFollow.length} nofollow**, **${measured.length - doFollow.length - noFollow.length} mixed**`,
  `- DR figures last refreshed **${meta.lastUpdated}**${meta.linkPolicyCheckedOn ? `; link policy **${meta.linkPolicyCheckedOn}**` : ''}`,
  // Required by the Ahrefs Domain Rating License that the DR figures are published under.
  '- Domain Rating by [Ahrefs](https://ahrefs.com/)',
].filter(Boolean).join('\n');

/**
 * FAQ answers are generated from the same data as the table, so the names,
 * counts and prices in them can never contradict the list above.
 */
const withFree = active.filter((d) => d.priceUsd === 0 || d.freeOption);
const names = (list) => list.map((d) => `${link(d)} (DR ${d.dr ?? '-'})`).join(', ');
const top5 = active.slice(0, 5);
const faq = [
  `### What are the best startup launch directories in ${meta.lastUpdated.slice(0, 4)}?`,
  '',
  `By Ahrefs Domain Rating, the top five right now are ${top5.map((d) => `${link(d)} (DR ${d.dr}, ${price(d)})`).join(', ')}. The full ranked list of ${active.length} is in [the table above](#the-list). "Best" also depends on your budget and whether you want a dofollow link, so check the Price and Links columns too.`,
  '',
  '### Which startup launch directories are free?',
  '',
  `${withFree.length} of the ${active.length} have a free way to get listed: ${names(withFree)}. The free route usually means a queue, a badge on your site, or upvoting other launches, and the link is often nofollow unless you place top 3. The Price column shows what skipping that costs; the Notes column has the conditions.`,
  '',
  '### Which launch directories give dofollow backlinks?',
  '',
  `These were measured as **dofollow** on their listing pages: ${names(doFollow)}. Another ${measured.length - doFollow.length - noFollow.length} are **mixed** (some listings dofollow, some not), and the rest haven't been measured yet. See [what the Links column means](#what-the-links-column-means).`,
  '',
  '### What is the cheapest high-DR launch directory?',
  '',
  cheapestHighDr
    ? `The cheapest **paid** DR 70+ listing is ${link(cheapestHighDr)} at ${price(cheapestHighDr)} (DR ${cheapestHighDr.dr}). Sort by the **DR / $** column to compare value across the whole list.`
    : 'Sort by the **DR / $** column to compare value across the whole list.',
  '',
  '### How much does it cost to submit to every directory here?',
  '',
  `Submitting to all ${paid.length} paid listings costs **$${totalCost.toFixed(2)}** in total at current prices, plus the ${free.length} free ones. You don't need all of them: the free ones plus a few DR 70+ dofollow listings cover most of the value.`,
  '',
  '### How many directories should I submit my startup to?',
  '',
  'Start with the free ones, then add paid listings in order of DR and price until the budget runs out. Spread submissions over a few weeks rather than one day. See [how to use this list](#how-to-use-this-list).',
  '',
  '### How is this list ranked and how often is it updated?',
  '',
  `Strictly by Ahrefs Domain Rating, highest first, with no paid placements. The list is kept to the top ${active.length}. DR figures were last refreshed on **${meta.lastUpdated}**.`,
  '',
  '### Can I add my launch directory?',
  '',
  'Yes, if it is a live launch directory and its DR is high enough to make the top 25. See [CONTRIBUTING.md](CONTRIBUTING.md). Apps, tools and other products are not directories and are closed without review.',
].join('\n');

/**
 * Replace the content between `<!-- BEGIN:x -->` and `<!-- END:x -->`.
 * A function replacer is required: the generated body contains `$` (prices),
 * which a string replacement would treat as regex backreferences.
 */
function fill(md, key, body) {
  const begin = `<!-- BEGIN:${key} -->`;
  const end = `<!-- END:${key} -->`;
  const re = new RegExp(`${begin}[\\s\\S]*?${end}`);
  if (!re.test(md)) throw new Error(`README.md is missing the ${key} markers`);
  return md.replace(re, () => `${begin}\n${body}\n${end}`);
}

/**
 * The submission tracker is a fork-and-fill CSV of every active directory.
 * Generated rather than hand-maintained so it can't drift from the list.
 */
const trackerPath = join(root, 'templates', 'tracker.csv');
const trackerCsv = [
  'directory,url,price_usd,submitted_on,status,live_listing_url,approved_on,referrals_30d,notes',
  ...active.map((d) => `"${d.name}","${d.url ?? ''}",${d.priceUsd},,,,,,`),
].join('\n') + '\n';

const original = readFileSync(readmePath, 'utf8');
let out = original;
out = fill(out, 'STATS', stats);
out = fill(out, 'TABLE', activeTable);
out = fill(out, 'FAQ', faq);

if (process.argv.includes('--check')) {
  const trackerStale = readFileSync(trackerPath, 'utf8') !== trackerCsv;
  if (out !== original || trackerStale) {
    console.error('Generated files are out of date. Run `node scripts/generate.mjs` and commit the result.');
    process.exit(1);
  }
  console.log('Generated files are up to date.');
} else {
  writeFileSync(readmePath, out);
  writeFileSync(trackerPath, trackerCsv);
  console.log(`README.md + templates/tracker.csv updated - ${active.length} active.`);
}

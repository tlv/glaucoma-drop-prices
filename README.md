# Glaucoma Drop Prices

A one-page tool showing what glaucoma medications cost at
[Mark Cuban Cost Plus Drugs](https://www.costplusdrugs.com/), intended as a handout for patients.

**Live page: https://tlv.github.io/glaucoma-drop-prices/**

Medications are grouped one card per drug, with each strength and bottle size as an option inside it, so a
drug sold in five variations reads as one entry rather than five results. Every option links directly to
that exact product page.

## How prices are calculated

Prices come from the [Cost Plus Drugs public API](https://costplusdrugs.github.io/apidocs/).

The API's `unit_price` field is Cost Plus's **acquisition cost, not the customer price**. The actual price
is:

```
unit_price × quantity × 1.15 + $5.00 pharmacy fee
```

This was verified to the cent against the API's own `requested_quote` values. Two consequences:

- For pills, `unit_price` is per tablet, so quantity is the pack size. For drops, it is already per bottle.
- The $5 fee is charged **once per medication line, not per bottle**. Three bottles of latanoprost is
  $11.83, not 3 × $7.28. The page notes this rather than showing a misleading multi-bottle price.

Shipping (about $5 per order) is not included.

## Which products appear

The API has no category field, so glaucoma products are selected by active ingredient — see
`TOPICAL_ACTIVES`, `ORAL_ACTIVES`, and `EXCLUDED_BRANDS` in `index.html`.

A topical active only counts when it comes as a non-pill, because the same molecules are sold as tablets
for unrelated conditions (betaxolol and timolol for blood pressure, pilocarpine for dry mouth). Oral
carbonic anhydrase inhibitors are included and sorted to the bottom under their own heading.

**Latisse is deliberately excluded.** It is bimatoprost sold for cosmetic eyelash growth, applied to the
lash line rather than instilled in the eye, and listing it beside glaucoma drops invites ordering the wrong
product. The genuine glaucoma bimatoprost 0.03% (Lumigan) is still listed.

Because selection is ingredient-based, a new non-glaucoma product sharing an active ingredient could appear
after a refresh. Worth a clinician's glance after updating.

## Updating prices

The page fetches live prices when someone clicks **Update prices** — the API sends
`Access-Control-Allow-Origin: *`, so this works with no proxy or server.

The built-in snapshot is what patients see *before* that first click, so if it goes stale the prices shown
on load are wrong. Refresh it with:

```sh
node build-snapshot.js
git commit -am "Update prices" && git push
```

That rewrites the embedded data and the displayed date. It reads the selection rules and pricing constants
out of `index.html`, so the snapshot cannot drift from what the live refresh produces.

## Notes

- Scraping `costplusdrugs.com` directly returns HTTP 403 to non-browser clients. The API is the only
  workable automated route.
- Prices are estimates for comparison, not quotes. The page says so, and links out for the real figure.

# Matching Traditional Chinese text in scrapers and filters

Load this when a scraper, alert or filter reads Traditional Chinese listings (rent, second-hand goods, jobs).

## Numbers

- Accept the forms `X萬Y(千)` ("X ten-thousands, Y thousands") and `一萬八` (18,000).
- Accept ranges. Compare the highest number of the range with the user's upper limit.

## Places

- Match the full district together with its city: `台北市大安區`.
- Do not match a bare substring. It also hits road names, parks, and districts of the same name in another city.

## Permissions, for example pets

| Text | Meaning |
|---|---|
| 不可, 不可以, 禁止, 不接受, 請勿, X不可 | Refused |
| 可議 | Negotiable. This is not a yes |

Check for refusals before looking for a word that means "allowed", because 不可以 contains 可以.

## False positives to put in the tests

- A road or park whose name contains the district name.
- The same district name in another city.
- A refusal that contains the word for "allowed".
- 可議 counted as a yes.
- A price range whose low end fits and whose high end does not.

# Same Flight

[Open Same Flight](https://coolcode.ca/sameflight/) · [CoolCode](https://coolcode.ca/)

Search by carrier, flight number, airport, city or departure date. Compare distinct decisions with the individual order statements published for that departure. Filter by issue and remedy, and open an original decision number or the official table. The table includes dismissals as well as orders awarding compensation, reimbursement or a refund.

<!-- coolcode:guide -->
Open Air Canada AC186 from Vancouver to Toronto on May 1, 2025. All three decisions show dismissals. The agency lists one decision twice with the same public details, giving four rows. Try WestJet WS1877 to see how one decision can order payment and also dismiss an item.
<!-- /coolcode:guide -->

## Permanent departure reports

Read [AC186](https://coolcode.ca/sameflight/departures/ac186-2025-05-01/), [WS1877](https://coolcode.ca/sameflight/departures/ws1877-2024-01-27/) or [F81100](https://coolcode.ca/sameflight/departures/f81100-2024-01-27/) without JavaScript. Each report links to the interactive filters and original agency entries. The offline build requires Node 20+ and Python 3. It derives these pages, directory links and sitemap entries from the current archive. If a featured flight disappears, review the keys in `scripts/departures.py` and the matching explorer examples before publishing.

## What happened on AC186?

The [departure summary](https://coolcode.ca/sameflight/#AC-AC186-2025-05-01-YVR-YYZ) and [agency results](https://portail-portal.otc-cta.gc.ca/en/listing-8514-decisions?flightNumber=AC186&flightDate=2025-05-01) show only dismissals for this departure. The table lists no order for compensation, expense reimbursement or a refund. It classifies the disruption as within the carrier’s control but required for safety. That classification alone does not explain each dismissal.

| Decision | Completed | Published rows | Outcome shown |
| --- | --- | ---: | --- |
| 501577-CO-2026 | July 9, 2026 | 1 | Dismissed |
| 490618-CO-2026 | August 27, 2026 | 1 | Dismissed |
| 501576-CO-2026 | August 27, 2026 | 2 | Dismissed |

The [filtered public export](https://portail-portal.otc-cta.gc.ca/api/CRO8514Rulings?flightNumber=AC186&flightDate=2025-05-01&ReturnAllData=true) repeats all public fields for 501576-CO-2026. It does not say why. The table cannot establish how many passengers were involved, the full reasons, amounts or whether money changed hands.

Compare [WestJet WS1877](https://coolcode.ca/sameflight/#WS-WS1877-2024-01-27-OGG-YVR) for decisions that contain both a payment order and a dismissal. The headline always covers the whole departure. Filters narrow the counts and select matching decision cards. Each card retains all outcomes for that decision on this departure, including outcomes outside the filter.

## Coverage and dates

[Browse departures by flight year](https://coolcode.ca/sameflight/departures/). The December 4, 2026 snapshot replaces nine examples with factual summaries of eligible rows from the full CTA export. The agency identifies its reporting window as September 30, 2023 through September 30, 2026. Its table updates quarterly. Same Flight uses manually reviewed snapshots.

Of 71,319 source rows, 71,312 passed the checks. One reported flight year was 0002 and six rows placed the flight after decision completion. No dates were guessed. The remaining rows cover 36,482 carrier, flight, date and route groups and 48,874 distinct decision numbers. Of those groups, 7,283 have multiple decisions. A decision can occur in several groups.

Only 13 included groups have 2025 flight dates and three have 2026 dates. The newest reported departure is [AC8671 on June 11, 2026](https://coolcode.ca/sameflight/#AC-AC8671-2026-06-11-YYZ-YYB). The latest with multiple decisions is [AC186 on May 1, 2025](https://coolcode.ca/sameflight/#AC-AC186-2025-05-01-YVR-YYZ). The latest included decision completion is September 29, 2026. The export gives no individual posting date. Flight dates are as reported and may contain errors. Recent departures have had less time to produce decisions.

## Using another departure

Open **Look up another flight or import CTA results**. Search the official portal using the flight number and date, then choose the **JSON** download below its table. Select that file in Same Flight. It replaces the current collection in memory. No file contents are transmitted or retained. **Restore published collection** returns to the published collection. The official search opens at the agency and sends the flight number and date entered on that form.

The importer reads the official JSON envelope (`aaData`) and checks the reported total when provided. It groups by `airlineCode`, `flightNumber`, `flightDateString` and the airport pair in `flightInfoLong`. Rows with missing identifiers, unparseable routes, or an explicit non-public flag are excluded and counted. Unknown issue or order labels remain visible. Each eligible row counts as a published order row, and each `decisionNumber` counts once inside the applicable group and filter. One decision may occur under several order statements. The official number-and-date search can include several airport pairs, as the AA1516 example shows.

## Source and reproduction

Source: Canadian Transportation Agency, [Air travel complaint decisions and orders](https://portail-portal.otc-cta.gc.ca/en/listing-8514-decisions). Same Flight publishes its own factual counts and grouped summaries by public decision number with links to the originals. Personal circumstances and award amounts are outside these summaries. Counts describe published records for the selected groups. The portal links the [Government of Canada terms and conditions](https://www.canada.ca/en/transparency/terms.html), which distinguish non-commercial reproduction and commercial redistribution. The complete agency file is not distributed here. Each decision summary groups matching issue, order, carrier classification and completion date, retaining the number of source rows. Identical displayed fields can conceal distinctions absent from the public table. The build reconciles every departure’s decision and row totals.

The default build is offline. For a new edition, verify the reporting dates on the agency page and run `node scripts/refresh.mjs 2023-09-30 2026-09-30` with the actual start and end. Alternatively append a saved unfiltered export path and its UTC retrieval date. Use Node 20 or later. The importer reconciles all three source totals, requires public status, usable identifiers and valid dates, excludes flights before powered aviation or after decision completion, trims outer flight-number whitespace and checks for substantial coverage loss. It records the source SHA-256 and replaces the compressed aggregate snapshot atomically. Keep the original export outside the repository.

Review counts, omissions, dates and new examples before publishing. Update the coverage notes and tests as needed. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, `python3 scripts/build.py` and `python3 tests/browser_smoke.py` with Playwright Chromium installed. CHROMIUM_PATH can point to a system binary. The build creates status.json, the search index, monthly details, the year directory and sitemap. The browser requests the relevant public month when a departure is selected. Local imports remain in memory. City and airline names supplement a subset of codes. Search by airport or carrier code for full coverage. Push to main to publish through GitHub Pages.

# Same Flight

[Open Same Flight](https://coolcode.ca/sameflight/) · [CoolCode](https://coolcode.ca/)

Search by carrier, flight number, airport, city or departure date. Compare distinct decisions with the individual order statements published for that departure. Filter by issue and remedy, and open an original decision number or the official table. The table includes dismissals as well as orders awarding compensation, reimbursement or a refund.

<!-- coolcode:guide -->
Try three flights. Move the slider to predict the outcome, then tap a seat to open the decision. On Flair F81100 from Montréal to Fort Lauderdale, 22 of 26 published decisions ordered compensation for inconvenience. Each seat represents a decision number. The records give neither passenger counts nor proof of payment.
Search for AC186 or AC 186 to see that flight across dates. Add YVR or 2025-05-01 to narrow the list. Full flight numbers exclude longer ones such as AC1865. Open the archived Air Canada AC186 report for Vancouver to Toronto on May 1, 2025. All three decisions show dismissals. The agency lists one decision twice with the same public details, giving four rows. Try WestJet WS1877 to see how one decision can order payment and also dismiss an item. The timeline measures days from the flight to each published completion. It includes any time before filing.
Choose Complaints per 100 flights and compare Flair with Porter. Their rates fell from 11.5 and 3.7 in January–March 2026 to 6.2 and 1.5 in April–June. Select a quarter to open each source row.
<!-- /coolcode:guide -->

The opening quiz and airline comparison work without downloading the full departure index. **Find a flight**, a direct departure link or an airport or year filter loads that index on demand. The selected month supplies the individual decisions.

## Play a flight

[Make a guess](https://coolcode.ca/sameflight/#cabin=f81100-2024-01-27) or [inspect the F81100 result](https://coolcode.ca/sameflight/#cabin=f81100-2024-01-27&show=1). Try [WestJet](https://coolcode.ca/sameflight/#cabin=ws1877-2024-01-27) for a decision with both a remedy and a dismissal. Try [Air Canada](https://coolcode.ca/sameflight/#cabin=ac186-2025-05-01) for repeated rows. The game uses the three preserved reports, independent of changes to the current collection. Each was checked against the filtered CTA export on December 24, 2026.

Seats follow completion date then decision number. Decisions with missing or ambiguous dates come last. A seat is a symbol for one distinct decision. It has no link to an actual person or a seating assignment. An order and a dismissal in one decision get a single ± symbol. A remedy includes an order for compensation for inconvenience, expenses or a refund. Guesses stay in memory until a reload or restart. A shared result includes only the archived departure key and the reveal flag. The agency links open the CTA’s public table.

Find a flight also offers a plane under the summary for any current or locally imported result. Select an issue or outcome to narrow the matching decisions. Each retains all its published entries. For large lists, the next and previous buttons move through groups of 28. Tap the legend to select an example, or use the arrow keys from a seat.

To expand the game, preserve the reviewed cases and source fields in scripts/example-departures.json, including the unique page slug for each new departure. Add an entry to makeDeck in web/cabin-model.mjs. Check the question against each individual outcome and add a test for its expected answer. The build writes cabin.json from the same records as the static reports. Leave previous slugs intact so shared links continue to open. Run the tests and build steps below and use the normal main deployment.

## Choose a direction

Set **From**, **To** or both to narrow the collection by the reported airport codes. Try YVR to YYZ with `AC 186`, then swap the airports to check the reverse direction. Switch the departure, press **See decisions** or use Enter in the search field to jump to the selected result. **Clear filters** starts a fresh search in the current collection.

The address for a matching published departure preserves the airports, year, scope, sort order and departure key. The text you type stays out of the link. The airport lists come from the current collection, including when you import a local export. Imported routes stay in the browser. The illustrated baggage tag links to the archived AC186 example, independently of the current search.

## Permanent departure reports

Read [AC186](https://coolcode.ca/sameflight/departures/ac186-2025-05-01/), [WS1877](https://coolcode.ca/sameflight/departures/ws1877-2024-01-27/) or [F81100](https://coolcode.ca/sameflight/departures/f81100-2024-01-27/) without JavaScript. The reports preserve the December 4, 2026 examples in `scripts/example-departures.json`. Each report links to the agency and to the interactive filters while that departure appears in the current archive. The offline build requires Node 20+ and Python 3.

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

[Browse departures by flight year](https://coolcode.ca/sameflight/departures/). The current edition shows the CTA’s reporting window, the latest included departure and decision completion dates, and when Same Flight retrieved and checked the source. The CTA updates its table quarterly. Same Flight checks it monthly.

In the December 4, 2026 edition, the CTA’s reporting window ran from September 30, 2023 through September 30, 2026. Of 71,319 source rows, 71,312 passed the checks. One reported flight year was 0002 and six rows placed the flight after decision completion. The remaining rows covered 36,482 carrier, flight, date and route groups and 48,874 distinct decision numbers. Of those groups, 7,283 had multiple decisions. A decision can occur in several groups.

That edition included only 13 groups with 2025 flight dates and three with 2026 dates. Its newest reported departure was AC8671 on June 11, 2026, and its latest with multiple decisions was [AC186 on May 1, 2025](https://coolcode.ca/sameflight/departures/ac186-2025-05-01/). The latest included decision completion was September 29, 2026. The export gives no individual posting date. Flight dates are as reported and may contain errors. Recent departures have had less time to produce decisions.

## Using another departure

Open **Look up another flight or import CTA results**. Search the official portal using the flight number and date, then choose the **JSON** download below its table. Select that file in Same Flight. It replaces the current collection in memory. No file contents are transmitted or retained. **Restore published collection** returns to the published collection. The official search opens at the agency and sends the flight number and date entered on that form.

The importer reads the official JSON envelope (`aaData`) and checks the reported total when provided. It groups by `airlineCode`, `flightNumber`, `flightDateString` and the airport pair in `flightInfoLong`. Rows with missing identifiers, unparseable routes, or an explicit non-public flag are excluded and counted. Unknown issue or order labels remain visible. Each eligible row counts as a published order row, and each `decisionNumber` counts once inside the applicable group and filter. One decision may occur under several order statements. The official number-and-date search can include several airport pairs, as the AA1516 example shows.

## Source and reproduction

Source: Canadian Transportation Agency, [Air travel complaint decisions and orders](https://portail-portal.otc-cta.gc.ca/en/listing-8514-decisions). Same Flight publishes its own factual counts and grouped summaries by public decision number with links to the originals. Personal circumstances and award amounts are outside these summaries. Counts describe published records for the selected groups. The portal links the [Government of Canada terms and conditions](https://www.canada.ca/en/transparency/terms.html), which distinguish non-commercial reproduction and commercial redistribution. The complete agency file is not distributed here. Each decision summary groups matching issue, order, carrier classification and completion date, retaining the number of source rows. Identical displayed fields can conceal distinctions absent from the public table. The build reconciles every departure’s decision and row totals.

The default build is offline. GitHub Actions runs [Check the CTA decisions export](https://github.com/jsdyer/sameflight/actions/workflows/refresh.yml) at 11:43 UTC on the 12th of each month. Run `node scripts/refresh.mjs` to perform that check locally. It verifies the reporting dates on the CTA listing before and after downloading the full export. It records the successful check timestamp in `status.json` even when the agency has the same edition. The retrieval date advances when a different edition is stored. A source error or validation failure fails the run and leaves the existing deployment available.

If the CTA changes its listing format, review the published dates and run `node scripts/refresh.mjs START END` with those dates in YYYY-MM-DD format. For a saved, unfiltered CTA export, append its path and UTC retrieval date. Use Node 20 or later. The importer reconciles all three source totals, requires public status, usable identifiers and valid dates, excludes flights before powered aviation or after decision completion, trims outer flight-number whitespace and checks for substantial coverage loss. It records the source SHA-256 and replaces the compressed aggregate snapshot atomically. Keep the original export outside the repository.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, `python3 scripts/build.py` and `python3 tests/browser_smoke.py` with Playwright Chromium installed. CHROMIUM_PATH can point to a system binary. The build creates status.json, the search index, monthly details, the year directory and sitemap. The browser requests the relevant public month when a departure is selected. Local imports remain in memory. City and airline names supplement a subset of codes. Search by airport or carrier code for full coverage. Push to main to publish through GitHub Pages.

## Complaints per 100 flights

[Compare quarterly rates](https://coolcode.ca/sameflight/#rates). This standalone view uses the [CTA carrier tables](https://otc-cta.gc.ca/eng/air-travel-complaints-100-flights-airline) and their Cirium flight denominators, separately from the monthly decision check. It includes both Canadian and foreign airlines. Eligibility requires at least 100 flights overall and at least one complaint per 100 flights in a quarter. The counts exclude accessibility complaints. A submission may still be awaiting review. Rates cannot be reconstructed from departure decisions.

Three reviewed HTML captures are preserved in `data/airline-rates/`. A later release can change earlier observations. For example, Air Canada in July–September 2025 moved from 4.3 to 4.4 per 100 flights between two editions. The change list compares adjacent saved releases only where airline name, table and quarter match. Dashes and N/A stay missing.

For each quarterly review, save the new publisher HTML using `gzip -n -c page.html > data/airline-rates/YYYY-MM-checked-YYYY-MM-DD.html.gz`. Add its relative path, final calendar month, retrieval date, original URL, uncompressed SHA-256 and count of airlines in each table to `rate-sources.json`. Run `python3 scripts/airline_rates.py > /tmp/rates.json`. Verify both scopes, the four quarter headings and changed entries before copying the result to `web/airline-rates.json`. Keep earlier captures in Git. Update the reviewed examples, test the site and publish using the normal Pages procedure. The URL records the selected edition, pair and quarter. No flight search text or imported record is included.

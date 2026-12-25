"""Exercise the built tool at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import json
import shutil
import tempfile
import re
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    data = json.loads((ROOT / "dist/departures.json").read_text())
    latest_year = data["latestFlight"][:4]
    first_multiple = next(f for f in data["departures"] if f["count"] > 1)
    has_ac186 = any(f["key"] == "AC-AC186-2025-05-01-YVR-YYZ" for f in data["departures"])
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                loads = []
                page.on("request",lambda req:loads.append(req.url) if "/departures.json" in req.url else None)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector("#seatGuess")
                assert page.locator("#cabin .seat").count()==26
                page.locator("#seatGuess").fill("22")
                page.click("#revealFlight")
                assert "22 of 26" in page.inner_text("#cabinTitle")
                assert "Exactly" in page.inner_text(".seatSummary")
                assert page.locator("#cabin .seat.order").count()==22
                assert "22" not in page.url
                assert "#cabin=f81100-2024-01-27&show=1" in page.url
                page.locator("#cabin .seatKey button").last.click()
                assert "Dismissed" in page.inner_text(".seatDetails")
                assert "decisionNumber=" in page.locator(".seatDetails a").get_attribute("href")
                page.locator("#cabin .seat").first.press("ArrowRight")
                assert "Decision 2 of 26" in page.inner_text(".seatNav")
                page.reload()
                page.wait_for_selector("#nextFlight")
                assert "Exactly" not in page.inner_text(".seatSummary")
                page.set_viewport_size({"width":320,"height":800})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.click("#nextFlight")
                page.locator("#seatGuess").fill("1")
                page.click("#revealFlight")
                assert "3 of 7" in page.inner_text("#cabinTitle")
                assert "guess was 1" in page.inner_text(".seatSummary")
                assert page.locator("#cabin .seat.both").count()==3
                assert page.locator(".seatEntry").count()>=2
                page.click("#nextFlight")
                page.locator("#seatGuess").press("End")
                page.click("#revealFlight")
                assert page.locator("#cabin .seat.dismissed").count()==3
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.click("#nextFlight")
                page.wait_for_selector("#seatGuess")
                assert page.locator("#cabin .seat").count()==26
                assert not loads, "The quiz must not fetch the departure collection"
                page.click("#flightsTab")
                page.wait_for_selector(".route")
                assert len(loads)==1
                assert latest_year in page.inner_text(".board")
                for width in (1280, 350):
                    page.set_viewport_size({"width":width,"height":850})
                    page.click("#ratesTab")
                    page.wait_for_selector(".rateColumn")
                    assert "6.2" in page.inner_text("#rateRead") and "1.5" in page.inner_text("#rateRead")
                    page.locator('.rateColumn').nth(2).click()
                    assert "11.5" in page.inner_text("#rateRead")
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    loads.clear()
                    page.reload()
                    page.wait_for_selector("#rateRead a")
                    assert not loads, "The airline table is independent of the departure collection"
                    assert "11.5" in page.inner_text("#rateRead")
                    page.click("#revisionCount")
                    page.locator("#revisionList button").first.click()
                    assert page.input_value('#airA')=='Air Canada'
                    page.select_option("#rateEdition","2")
                    page.select_option("#airB","Air Liaison")
                    assert "N/A" in page.inner_text("#rateRead")
                    page.select_option("#rateEdition","0")
                    page.select_option("#airA","Flair Airlines")
                    page.select_option("#airB","Porter Airlines")
                    page.click("#flightsTab")
                    page.wait_for_selector(".route")
                    assert len(loads)==1
                page.set_viewport_size({"width":1280,"height":1000})
                page.click("#several")
                page.wait_for_selector(".counts strong")
                assert page.input_value("#departure") == first_multiple["key"]
                assert int(page.locator(".counts strong").first.inner_text()) == first_multiple["count"]
                page.locator(".elapsed-axis button").first.click()
                assert "decisionNumber=" in page.locator(".elapsed a").get_attribute("href")
                page.locator(".answer button").click()
                assert "decisionNumber=" in page.locator(".decisions a").first.get_attribute("href")
                page.select_option("#scope","all")
                page.select_option("#year", "")
                for query in ("AC186", "AC 186", "ac-186"):
                    page.locator("#search").fill(query)
                    choices = page.locator("#departure option").all_text_contents()
                    expected = [d for d in data["departures"] if re.fullmatch(r"AC[ -]?0*186",d["flight"],re.I)]
                    assert len(choices)==min(100,len(expected)) and choices, (query, errors)
                    assert all(re.fullmatch(r"AC[ -]?0*186",row.split(" · ")[1],re.I) for row in choices)
                if has_ac186:
                    page.locator("#search").fill("AC186 2025-05-01")
                    page.select_option("#origin", "YYZ")
                    page.select_option("#destination", "YVR")
                    page.click("#reverse")
                    assert page.input_value("#departure") == "AC-AC186-2025-05-01-YVR-YYZ"
                    page.locator("#search").press("Enter")
                    page.wait_for_selector("#result:focus")
                    assert "origin=YVR" in page.url and "destination=YYZ" in page.url
                    page.reload()
                    page.wait_for_selector(".board")
                    assert page.input_value("#origin") == "YVR"
                    assert page.input_value("#destination") == "YYZ"
                    page.click("#clear")
                    assert page.input_value("#origin") == page.input_value("#destination") == ""
                page.locator("#search").fill("nonesuch")
                assert page.locator("#show").is_disabled()
                assert "No matching" in page.locator("#result").inner_text()
                page.locator("#import summary").click()
                row={"flightInfoLong":"F8-F81100-2024-01-27-YUL-FLL","airlineCode":"F8","flightNumber":"F81100","flightDateString":"2024-01-27","decisionNumber":"TEST","issueTier1En":"Flight Disruption","orderStatementEn":"Dismissed"}
                rows = [row, {**row,"orderStatementEn":"Order to refund","issueTier1En":"Baggage"}, {**row,"decisionNumber":"OTHER"}]
                page.locator("#file").set_input_files({"name":"sample.json","mimeType":"application/json","buffer":json.dumps({"aaData":rows}).encode()})
                page.wait_for_selector("#reset:visible")
                assert [n.inner_text() for n in page.locator(".counts strong").all()] == ["2","3"]
                page.select_option("#origin", "YUL")
                assert "origin=YUL" not in page.url
                assert page.locator("#destination option").count() == 3
                page.select_option("#statement","Dismissed")
                assert page.locator(".decisions article").count()==2
                assert "refund" in page.inner_text(".decisions").lower()
                page.click(".searchPlane summary")
                page.wait_for_selector(".searchPlane .seat",timeout=4500)
                assert page.locator(".searchPlane .seat").count()==2
                assert page.locator(".searchPlane .seat.both").count()==1
                assert "OTHER" not in page.url and "TEST" not in page.url
                page.select_option("#issue","Baggage")
                assert [n.inner_text() for n in page.locator(".counts strong").all()] == ["1","1"]
                assert "dismiss" in page.inner_text(".decisions").lower()
                page.locator("#reset").click()
                page.locator("#import summary").click()
                page.wait_for_selector(".board")
                assert latest_year in page.inner_text(".board")
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/departures/")
                page.locator(f'a[href="../?year={latest_year}"]').click()
                page.wait_for_selector(".board")
                assert page.input_value("#year")==latest_year
                page.click("#recent")
                page.wait_for_selector(".board")
                assert page.input_value("#sort")=="last"
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.set_viewport_size({"width":320,"height":800})
                page.locator("#examples a").first.click()
                assert page.url.endswith("/departures/ac186-2025-05-01/")
                assert "All 3 decisions show only dismissals" in page.inner_text(".answer")
                assert "501576-CO-2026 has 2 rows" in page.inner_text(".answer")
                assert page.locator(".decisions article").count()==3
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "ac186.png"))
                if has_ac186:
                    page.get_by_text("See this departure in the current collection").click()
                    page.wait_for_selector(".route")
                    assert page.input_value("#departure")=="AC-AC186-2025-05-01-YVR-YYZ"
                    page.get_by_text("Read the archived departure report").click()
                    assert page.url.endswith("/departures/ac186-2025-05-01/")
                static=browser.new_page(java_script_enabled=False,viewport={"width":320,"height":800})
                static.goto(f"http://127.0.0.1:{server.server_port}/example-tool/departures/")
                static.locator(".worked a").first.click()
                assert static.locator(".decisions article").count()==3
                static.close()
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, source data, interactive filters and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()

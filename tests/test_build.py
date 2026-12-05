import gzip
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata
from departures import EXAMPLES


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img', page)
        self.assertNotIn('{{', page)
        self.assertIn('href="./style.css"', page)
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_reports_link_archive_directory_sitemap_and_agency(self):
        build(self.root)
        site = self.root / "dist"
        directory = (site / "departures/index.html").read_text()
        sitemap = (site / "sitemap.xml").read_text()
        index = json.loads((site / "departures.json").read_text())
        reports = json.loads(EXAMPLES.read_text())["departures"]
        included = {f["key"] for f in index["departures"]}
        self.assertEqual(len(reports), 3)
        for flight in reports:
            slug = flight["page"]
            url = "https://coolcode.ca/sameflight/departures/" + slug + "/"
            html = (site / "departures" / slug / "index.html").read_text()
            self.assertIn(f'href="./{slug}/"',directory)
            self.assertIn(f'<loc>{url}</loc>',sitemap)
            self.assertIn(f'rel="canonical" href="{url}"',html)
            self.assertEqual('../../#'+flight["key"] in html, flight["key"] in included)
            self.assertEqual(html.count('decisionNumber='),flight["count"])
            self.assertIn('flightNumber='+flight["flight"],html)
            if flight["flight"] == "AC186":
                self.assertIn("501576-CO-2026 has 2 rows",html)
                self.assertIn("All 3 decisions show only dismissals",html)

    def test_rolled_out_departures_keep_archived_reports(self):
        archive = self.root / "web/archive.json.gz"
        data = json.loads(gzip.decompress(archive.read_bytes()))
        examples = json.loads(EXAMPLES.read_text())["departures"]
        keys = {f["key"] for f in examples}
        data["departures"] = [f for f in data["departures"] if f["key"] not in keys]
        data["orders"] = sum(f["all"]["orders"] for f in data["departures"])
        archive.write_bytes(gzip.compress(json.dumps(data).encode()))
        build(self.root)
        for item in examples:
            report = self.root / "dist/departures" / item["page"] / "index.html"
            self.assertIn("This report preserves", report.read_text())
            self.assertNotIn("See this departure in the current collection", report.read_text())

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()

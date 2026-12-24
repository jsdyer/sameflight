import gzip,json,unittest
from scripts.airline_rates import BASE, collection, parse

class RateTests(unittest.TestCase):
    def test_archive(self):
        editions=collection()
        self.assertEqual(editions,json.loads((BASE/'web/airline-rates.json').read_text()))
        self.assertEqual(editions[0]['airlines']['Flair Airlines']['rates'][-2:],[11.5,6.2])
        source=editions[0]
        raw=gzip.decompress((BASE/source['capture']).read_bytes())
        for bad in (raw[:20000],raw.replace(b'April to June',b'April to May')):
            with self.assertRaises(ValueError):parse(bad,source)

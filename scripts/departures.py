"""Build the public search index, monthly detail files and dated directory."""
from collections import defaultdict
import gzip
from html import escape
import json
from pathlib import Path
import subprocess
from urllib.parse import quote

EXAMPLES = Path(__file__).with_name('example-departures.json')


def write(path,data):
    path.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False),encoding='utf-8')


def publish(stage):
    archive=stage/'archive.json.gz'
    data=json.loads(gzip.decompress(archive.read_bytes()))
    archive.unlink()
    flights=data.pop('departures')
    if not flights or sum(f['all']['orders'] for f in flights)!=data['orders']:
        raise ValueError('Departure totals do not reconcile')
    years=defaultdict(list)
    shards=defaultdict(dict)
    index=[]
    examples=json.loads(EXAMPLES.read_text(encoding='utf-8'))
    write(stage/'cabin.json',examples)
    example_pages={f['key']:f['page'] for f in examples['departures']}
    for f in flights:
        years[f['date'][:4]].append(f)
        if f['key'] in example_pages:
            f['page']=example_pages[f['key']]
        cases=f['cases']
        ids={c['id'] for c in cases}
        if (len(ids)!=len(cases) or len(ids)!=f['all']['decisions'] or
            sum(item['rows'] for c in cases for item in c['items'])!=f['all']['orders']):
            raise ValueError('Decision details do not reconcile for '+f['key'])
        shards[f['date'][:7]][f['key']]={'all':f['all'],'issues':f['issues'],'cases':cases}
        index.append({k:v for k,v in f.items() if k not in ('all','issues','cases')} |
                     {'count':f['all']['decisions'],'orders':f['all']['orders']})
    folder=stage/'departures'
    folder.mkdir()
    for month,values in shards.items():
        write(folder/(month+'.json'),values)
    data.update(groups=len(index),latestFlight=flights[0]['date'],
                latestCompletion=max(f['last'] for f in flights),
                multiple=sum(f['count']>1 for f in index))
    check_file=stage/'check.json'
    if check_file.exists():
        check=json.loads(check_file.read_text(encoding='utf-8'))
        check_file.unlink()
        if (check['source_sha256'],check['start'],check['end'])==(data['sha256'],data['start'],data['end']):
            data['checked_at']=check['checked_at']
    write(stage/'status.json',data)
    write(stage/'departures.json',dict(data,departures=index))
    paths=list(example_pages.values())
    if len(set(paths)) != len(examples['departures']):
        raise ValueError('Review conflicting worked examples before publishing')
    examples=subprocess.check_output(
        ['node',str(Path(__file__).with_name('outcome-pages.mjs')),str(stage),str(EXAMPLES)],text=True)
    rows=[]
    def link(f):
        return (f'<a href="../#{quote(f["key"])}">{escape(f["flight"])} · '
                f'{f["from"]}–{f["to"]} · {f["date"]}</a> ({f["all"]["decisions"]:,})')
    for year,group in sorted(years.items(),reverse=True):
        multi=[f for f in group if f['all']['decisions']>1]
        rows.append(f'<tr><th><a href="../?year={year}">{year}</a></th><td>{len(group):,}</td>'
                    f'<td>{len(multi):,}</td><td>{link(group[0])}</td><td>{link(multi[0]) if multi else "None"}</td></tr>')
    page=f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Canadian air travel complaint decisions by departure year · Same Flight</title>
<meta name="description" content="Browse flight dates in Canadian Transportation Agency complaint decisions. Find the newest departures and the latest flights with multiple decisions.">
<link rel="canonical" href="https://coolcode.ca/sameflight/departures/"><link rel="icon" type="image/svg+xml" href="../mark.svg"><link rel="stylesheet" href="../style.css">
<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head>
<body><header><div class="top"><a href="/">CoolCode</a><a href="../">Same Flight</a></div>
<h1>Air travel decisions by departure year</h1></header><main>
<h2>Read a flight’s complaint outcomes</h2><ul class="worked">{examples}</ul>
<h2>Browse by year</h2><p>Select a year to search its flights. The last two columns show examples from the latest available date in each category, with distinct decision counts in parentheses.</p>
<p>The CTA table covers decisions from {data['start']} through {data['end']}. Retrieved {data['retrieved']}. The latest included flight was {data['latestFlight']}. The agency records when a decision was completed. Its individual posting date is unavailable.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Departure years"><table><thead><tr><th>Flight year</th><th>Departures</th><th>With multiple decisions</th><th>Newest departure</th><th>Newest with multiple decisions</th></tr></thead><tbody>{''.join(rows)}</tbody></table></div>
<p>Departures group the reported carrier, flight number, date and airport pair. Older flights have had more time for complaints to reach a decision. These counts cannot establish an airline’s complaint rate or the likelihood of compensation.</p>
<p><a href="../">Search all departures</a> · <a href="https://portail-portal.otc-cta.gc.ca/en/listing-8514-decisions">Official CTA decisions and orders</a></p></main><footer>By Jeffrey Dyer</footer></body></html>'''
    (folder/'index.html').write_text(page,encoding='utf-8')
    (stage/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        '<url><loc>https://coolcode.ca/sameflight/</loc></url>'
        '<url><loc>https://coolcode.ca/sameflight/departures/</loc></url>'
        + ''.join(f'<url><loc>https://coolcode.ca/sameflight/departures/{slug}/</loc></url>' for slug in paths)
        + '</urlset>\n')

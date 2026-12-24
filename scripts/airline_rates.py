"""Read the CTA's explicit quarterly headers. Reject unreviewed table changes."""
from html.parser import HTMLParser
from pathlib import Path
import gzip, hashlib, json, re

BASE=Path(__file__).resolve().parents[1]
MONTHS=['April to June','July to September','October to December','January to March']

class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables=[]
        self.cell=None
        self.part=None
        self.heading=''

    def handle_starttag(self,tag,attrs):
        if tag=='table': self.tables.append(dict(heading=self.heading,thead=[],tbody=[]))
        if tag in ('thead','tbody'): self.part=tag
        if self.part and tag=='tr': self.tables[-1][self.part].append([])
        if (self.part and tag in ('td','th')) or tag=='h2':
            self.cell=[]
            self.attrs=dict(attrs)

    def handle_data(self,data):
        if self.cell is not None:self.cell.append(data)

    def handle_endtag(self,tag):
        if tag in ('thead','tbody'): self.part=None
        if tag in ('th','td','h2') and self.cell is not None:
            text=' '.join(' '.join(self.cell).split())
            if tag=='h2': self.heading=text
            else: self.tables[-1][self.part][-1].append((self.attrs,text))
            self.cell=None

def read_quarters(header):
    years={}
    periods=[]
    for attrs,text in sum(header,[]):
        year=re.match(r'FY (\d{4})[–-](\d\d)',text)
        if year:
            start=int(year[1])
            if (start+1)%100!=int(year[2]): raise ValueError('Unknown fiscal year')
            years[attrs['id']]=start
        if '(Q' in text:
            quarter,=re.findall(r'\(Q([1234])\)',text)
            q=int(quarter)
            start=years[attrs.get('headers',attrs['id'])]
            if not text.endswith(MONTHS[q-1]+' (Q'+quarter+')'):
                raise ValueError('Month and quarter disagree')
            periods.append((attrs['id'],f'{start+(q==4)}-{(q%4+1)*3:02}'))
    if len(periods)!=4 or len(set(dict(periods).values()))!=4:
        raise ValueError('Expected four independent quarters')
    return periods

def rate(value):
    if value in ('—','N/A'): return value
    if not re.fullmatch(r'\d+(?:\.\d+)?',value): raise ValueError(f'Unknown rate {value}')
    return float(value)

def parse(raw,config):
    data=Tables()
    data.feed(raw.decode('utf-8-sig'))
    if len(data.tables)!=2: raise ValueError('Both CTA tables required')
    airlines={}
    dates=None
    for table,name,count in zip(data.tables,['Canadian','foreign'],config['counts'],strict=True):
        if name+' airlines' not in table['heading'] or len(table['tbody'])!=count:
            raise ValueError(f'Review {name} coverage')
        periods=read_quarters(table['thead'])
        ordered=sorted(dict(periods).values())
        if (dates and dates!=ordered) or ordered[-1]!=config['through']:
            raise ValueError('Mismatched periods')
        dates=ordered
        for row in table['tbody']:
            if len(row)!=6: raise ValueError('Short row')
            attrs,carrier=row[0]
            if not carrier or carrier in airlines: raise ValueError('Duplicate airline')
            cells={}
            for attr,text in row[1:-1]:
                period,=[key for field,key in periods if field in attr['headers'].split()]
                cells[period]=rate(text)
            airlines[carrier]=dict(id=attrs['id'],table=name,rates=[cells[d] for d in dates])
    return dict(quarters=dates,airlines=airlines,**config)

def read(config):
    raw=gzip.decompress((BASE/config['capture']).read_bytes())
    if hashlib.sha256(raw).hexdigest()!=config['sha256']: raise ValueError('Unreviewed HTML')
    return parse(raw,config)

def collection():
    editions=[read(c) for c in json.loads((BASE/'rate-sources.json').read_text())]
    if len(set(e['through'] for e in editions))!=len(editions): raise ValueError('Duplicate edition')
    return sorted(editions,key=lambda e:e['through'],reverse=True)

if __name__=='__main__':
    print(json.dumps(collection(),separators=(',',':'),ensure_ascii=False))

"""Independently verify every shipped question against fresh official IAAA HTML exports.
Run from the repository root: python tests/verify_questions.py
Add --media to check every referenced public image/video URL with HTTPS HEAD.
Reads questions.json and official HTTPS exports. Writes downloaded HTML, source
SHA-256 hashes and result.json only under the gitignored tmp/priority-audit/ (created if missing).
Does not modify the question bank or any deployed files. Uses Python stdlib only.
"""
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen,Request
from urllib.parse import urljoin,quote,urlsplit,unquote
from concurrent.futures import ThreadPoolExecutor
import json,re,hashlib,datetime,sys
root='https://public-eis.rta.government.bg/exam-questions/'
data=json.loads(Path('questions.json').read_text(encoding='utf-8'))
class Questions(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.depth=0;self.q=None;self.capture=None;self.rows={};self.title=[];self.answers=[];self.correct=False
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='table':
   self.depth+=1
   if 'question' in a.get('class','').split():self.q=a['id'][1:];self.start=self.depth;self.title=[];self.answers=[];self.image=None;self.video=None
  if not self.q:return
  if tag=='th' and 'p-b-14' in a.get('class','').split():self.capture='title'
  if tag=='i' and 'check' in a.get('class','').split():self.correct='correct' in a['class'].split()
  if tag=='var' and 'f-13' in a.get('class','').split():self.capture='answer';self.answer=[]
  if 'qpicture' in a.get('class','').split():
   m=re.search(r'url\((.*?)\)',a.get('style',''));self.image=m[1].strip("'\"") if m else None
  if tag=='source' and a.get('src','').endswith('.mp4'):self.video=a['src']
 def handle_data(self,t):
  if not self.q:return
  if self.capture=='title':self.title.append(t)
  if self.capture=='answer':self.answer.append(t)
 def handle_endtag(self,tag):
  if self.q:
   if tag=='th' and self.capture=='title':self.capture=None
   if tag=='var' and self.capture=='answer':self.answers.append((' '.join(''.join(self.answer).split()),self.correct));self.capture=None
   if tag=='table' and self.depth==self.start:
    self.rows[self.q]=dict(q=' '.join(''.join(self.title).split()),options=[a for a,c in self.answers],correct=[i for i,(a,c) in enumerate(self.answers) if c],image=self.image,video=self.video);self.q=None
  if tag=='table':self.depth-=1
cache=Path('tmp/priority-audit');cache.mkdir(parents=True,exist_ok=True)
urls=sorted({q['source'].split('#')[0] for k in ['categories','priority'] for q in data[k]})
def get(url):
 blob=urlopen(url,timeout=60).read();dest=cache/(hashlib.sha256(url.encode()).hexdigest()+'.html');dest.write_bytes(blob)
 parser=Questions();parser.feed(blob.decode('utf-8'));return url,parser.rows,hashlib.sha256(blob).hexdigest()
sources={};hashes={}
with ThreadPoolExecutor(max_workers=4) as pool:
 for url,rows,sha in pool.map(get,urls):sources[url]=rows;hashes[url]=sha
errors=[];count=0
for bank in ['categories','priority']:
 ids=set()
 for q in data[bank]:
  assert q['id'] not in ids;ids.add(q['id']);url=q['source'].split('#')[0];official=sources[url].get(q['id']);count+=1
  if not official:errors.append([bank,q['id'],'missing']);continue
  for field in ['q','options','correct','image','video']:
   expected=official[field]
   if field in ['image','video'] and expected:expected=urljoin(url,quote(expected,safe='/.:'))
   if expected!=q[field]:errors.append([bank,q['id'],field,expected,q[field]])
  assert q['correct'] and len(q['correct'])==len(set(q['correct'])) and all(0<=i<len(q['options']) for i in q['correct'])
media=[]
if '--media' in sys.argv:
 urls=sorted({q[k] for bank in ['categories','priority'] for q in data[bank] for k in ['image','video'] if q[k]})
 def head(url):
  try:
   with urlopen(Request(url,method='HEAD'),timeout=30) as r:
    kind=r.headers.get('Content-Type','');ok=r.status==200 and (kind.startswith('image/') or kind.startswith('video/'))
    return dict(url=url,status=r.status,type=kind,ok=ok)
  except Exception as e:return dict(url=url,ok=False,error=str(e))
 with ThreadPoolExecutor(max_workers=4) as pool:media=list(pool.map(head,urls))
 errors.extend(['media',x] for x in media if not x['ok'])
result=dict(checkedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),records=count,uniqueIds=len({q['id'] for k in ['categories','priority'] for q in data[k]}),sourceExports=len(sources),mediaChecked=len(media),errors=errors,sourceHashes=hashes,media=media)
cache.joinpath('result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in result.items() if k not in ['sourceHashes','media']},ensure_ascii=False,indent=2))
raise SystemExit(bool(errors))

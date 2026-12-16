"""Rebuild pinned, same-origin local speech assets and verify the recorded hashes."""
import gzip,hashlib,io,json,tarfile,zipfile
from pathlib import Path
from urllib.request import urlopen

root=Path(__file__).resolve().parents[1]
destination=root/'static/vendor/vosk'
manifest=json.loads((destination/'provenance.json').read_text())
def download(url,expected):
 with urlopen(url,timeout=60) as response:data=response.read()
 if hashlib.sha256(data).hexdigest()!=expected:raise ValueError('Source checksum mismatch: '+url)
 return data
package=download(manifest['library']['source'],manifest['library']['archiveSHA256'])
with tarfile.open(fileobj=io.BytesIO(package)) as archive:
 data=archive.extractfile('package/dist/vosk.js').read()
 if hashlib.sha256(data).hexdigest()!=manifest['files']['vosk-0.0.8.js']:raise ValueError('Library checksum mismatch')
 (destination/'vosk-0.0.8.js').write_bytes(data)
model=download(manifest['model']['source'],manifest['model']['sourceSHA256'])
out=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(model)) as source,gzip.GzipFile(filename='model.tar',fileobj=out,mode='wb',mtime=0) as compressed,tarfile.open(fileobj=compressed,mode='w') as archive:
 for member in source.infolist():
  name='model/'+member.filename.split('/',1)[1] if '/' in member.filename else 'model'
  if '..' in Path(name).parts:raise ValueError('Unsafe model path')
  item=tarfile.TarInfo(name);item.mtime=0
  if member.is_dir():item.type=tarfile.DIRTYPE;item.mode=0o755;archive.addfile(item)
  else:
   data=source.read(member);item.size=len(data);item.mode=0o644;archive.addfile(item,io.BytesIO(data))
data=out.getvalue()
if hashlib.sha256(data).hexdigest()!=manifest['files']['english-small-0.15.tar.gz']:raise ValueError('Packed model checksum mismatch')
(destination/'english-small-0.15.tar.gz').write_bytes(data)
print('Pinned local voice assets verified and rebuilt.')

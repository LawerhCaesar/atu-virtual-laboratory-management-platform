import subprocess
from pathlib import Path
import hashlib
from django.urls import reverse

def test_yankson_reference():
 assert hashlib.sha256(Path('static/js/yankson/engine.js').read_bytes()).hexdigest()=='7e34037a0d2c797f9594d8a9cca8dcb43ca1e8f60336bac74da27dfdb1360279'
 r=subprocess.run(['node','static/js/yankson/engine.js','--self-test'],capture_output=True,text=True)
 assert r.returncode==0,r.stdout+r.stderr

def test_yankson_login(client):
 assert client.get(reverse('core:yankson')).status_code==302


def test_speech_lifecycle_and_local_asset_integrity():
 import json
 result=subprocess.run(['node','--test','tests/yankson/speech.test.cjs'],capture_output=True,text=True)
 assert result.returncode==0,result.stdout+result.stderr
 folder=Path('static/vendor/vosk')
 manifest=json.loads((folder/'provenance.json').read_text())
 for name,digest in manifest['files'].items():
  assert hashlib.sha256((folder/name).read_bytes()).hexdigest()==digest,name


def test_voice_reader_controller_regressions():
 result=subprocess.run(['node','tests/yankson/voice-reader.cjs','static/js/yankson'],capture_output=True,text=True)
 assert result.returncode==0,result.stdout+result.stderr

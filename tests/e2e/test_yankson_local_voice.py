"""Actual local speech inference from generated audio. No recognition callback mocks."""
import json,os
from pathlib import Path
import pytest
from playwright.sync_api import expect
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]

@pytest.fixture(scope='module',params=['start','wrong','silence'])
def browser(browser,request):
 # Reuse the session Playwright driver. Starting a second sync driver while the
 # parent browser fixture is alive creates a conflicting asyncio loop.
 options={'headless':True,'args':['--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+str(Path('tests/fixtures/yankson',request.param+'.wav').resolve())]}
 if os.getenv('ATU_BROWSER_CHANNEL'):options['channel']=os.environ['ATU_BROWSER_CHANNEL']
 instance=browser.browser_type.launch(**options);instance.voice_case=request.param
 yield instance
 instance.close()

def test_actual_local_voice_through_microphone_to_engine(page,browser,demo_records,live_server):
 case=browser.voice_case;page.emulate_media(reduced_motion='reduce')
 page.goto(live_server.url+'/accounts/login/');page.get_by_label('Email address or index number',exact=True).fill(demo_records['student'].email);page.get_by_label('Password',exact=True).fill('DemoPass!742');page.get_by_role('button',name='Sign in',exact=True).click()
 page.goto(live_server.url+'/virtual-lab/ice/authenticated-engine-starting/');page.locator('#tour-close').click();page.locator('#yp-local-prepare').click()
 expect(page.locator('#yp-local-status')).to_contain_text('On-device voice ready',timeout=95000)
 page.locator('#yp-test-phrase').click()
 page.wait_for_function("['RESULT','ERROR','NO_RESULT','SESSION_TIMEOUT','STARTUP_TIMEOUT'].includes(document.querySelector('#yp-speech').dataset.state)",timeout=25000)
 status=page.locator('#yp-speech').inner_text();transcript=page.locator('#yp-transcript').inner_text()
 diagnostic=page.evaluate('YanksonPractical.metadata().events.filter(e=>["RESULT","SESSION_TIMEOUT","ERROR"].includes(e.code)).at(-1)')
 capture=diagnostic['captureConfiguration']
 assert capture['autoGainControl'] is False and capture['echoCancellation'] is False and capture['noiseSuppression'] is False
 assert capture['clippedSamples']==0,capture
 if case!='silence':assert capture['inputPeak']>.01,capture
 assert not page.evaluate('YanksonLab.row[2] || YanksonLab.row[3]')
 if case=='start':
  assert status.startswith('RESULT · MATCH — recognized'),(status,transcript)
  assert 'normalized: start' in transcript
  page.locator('#yp-practice').check();page.locator('#yp-hold').press('Space',delay=350)
  expect(page.locator('#ys-permission-countdown')).to_contain_text('voice permission remaining')
  page.locator('#yp-listen').click()
  expect(page.locator('#yp-start-source')).to_contain_text('accepted voice (on-device recognition)',timeout=10000)
  page.wait_for_function('YanksonLab.row[1]===3',timeout=10000)
 elif case=='wrong':
  assert 'NO MATCH' in status,(status,transcript)
  page.locator('#yp-practice').check();page.locator('#yp-hold').press('Space',delay=350)
  expect(page.locator('#ys-permission-countdown')).to_contain_text('voice permission remaining')
  page.locator('#yp-listen').click()
  expect(page.locator('#yp-reason')).to_contain_text('Wrong command',timeout=10000)
  assert not page.evaluate('YanksonLab.snapshot().rows.some(r=>r[13])')
 else:
  assert 'RESULT' not in status,(status,transcript)
 assert not page.evaluate('YanksonMicrophone.capturing')
 evidence={'case':case,'input':'generated audio through Chrome fake microphone; actual local Vosk inference, no callback mocks','diagnosticStatus':status,'transcript':transcript,'engineState':page.evaluate('YanksonLab.row[1]'),'metadata':page.evaluate('YanksonPractical.metadata()')}
 output=Path('test-results/voice-service');output.mkdir(parents=True,exist_ok=True);(output/f'integrated-{case}.json').write_text(json.dumps(evidence,indent=2))
 page.locator('#ys-reset').click()
 assert not page.evaluate('YanksonLab.row[2] || YanksonLab.row[3]')
 expect(page.locator('#yp-capture-progress')).to_contain_text('not tested yet')

"""New correction paths; legacy paths remain covered by their existing tests."""
import json
from pathlib import Path
import pytest
from playwright.sync_api import expect
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]
OUT=Path('test-results/dec17-research');OUT.mkdir(parents=True,exist_ok=True)
def login(page,records,live,path):
 page.emulate_media(reduced_motion='reduce');page.goto(live.url+'/accounts/login/');page.get_by_label('Email address or index number',exact=True).fill(records['student'].email);page.get_by_label('Password',exact=True).fill('DemoPass!742');page.get_by_role('button',name='Sign in',exact=True).click();page.goto(live.url+path);page.locator('#tour-close').click()

def test_brake_wilson_profile_ties_exports_reset_and_invalid(page,demo_records,live_server):
 login(page,demo_records,live_server,'/virtual-lab/brakelab/');page.locator('#brake-profile').select_option('wilson-thesis-1.0.0');page.locator('#brake-input-brakeDemand').fill('.8');page.get_by_role('button',name='Run Model',exact=True).click()
 expect(page.locator('[data-brake-output=regenerativeForceN]')).to_have_text('4347.8');expect(page.locator('#brake-limit')).to_contain_text('MOTOR_POWER');expect(page.locator('#brake-limit')).to_contain_text('BATTERY')
 with page.expect_download() as dl:page.get_by_role('button',name='Export JSON',exact=True).click()
 r=json.loads(Path(dl.value.path()).read_text());assert r['profile']=='wilson-thesis-1.0.0';assert r['interface']['outputs']['P_battery']==pytest.approx(60000);assert not r['interface']['nativeNumericCodesVerified']
 page.screenshot(path=str(OUT/'brake-study.png'),full_page=True);page.get_by_role('button',name='Reset to Baseline',exact=True).click();expect(page.locator('#brake-profile')).to_have_value('wilson-thesis-1.0.0');expect(page.locator('[data-brake-output=requestedForceN]')).to_have_text('2520.0')

@pytest.mark.parametrize('width',[1440,390])
def test_wheel_research_road_pair_and_exports(page,demo_records,live_server,width):
 page.set_viewport_size({'width':width,'height':900});login(page,demo_records,live_server,'/virtual-lab/vehicle-dynamics/wheel-slip-abs-tcs/');page.locator('#ws-profile').select_option('research-v1');expect(page.locator('#ws-input-roadMu')).not_to_be_visible();page.get_by_role('button',name='Run simulation',exact=True).click();expect(page.locator('#ws-status')).to_contain_text('Calculation complete',timeout=30000)
 r=page.evaluate('WheelSlipLab.result');assert r['solver']['plantStepS']==.001;assert r['solver']['controllerStepS']==.005;assert r['pairedControlOff']['config']['absEnabled'] is False;assert r['metrics']['stoppingTimeFromBrakeS']>0;expect(page.locator('#ws-research-comparison')).to_be_visible();page.locator('#ws-scrub').fill('2');expect(page.locator('#ws-road')).to_contain_text('wet')
 with page.expect_download() as dl:page.get_by_role('button',name='Export JSON',exact=True).click()
 exported=json.loads(Path(dl.value.path()).read_text());assert exported['checksums']==r['checksums'];assert len(exported['samples'])==18001
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(OUT/f'wheel-study-{width}.png'),full_page=True)
 page.add_script_tag(path='node_modules/axe-core/axe.min.js');issues=page.evaluate("async()=> (await axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations");assert not issues,issues


def test_edward_shared_real_battery_metadata_and_standalone_recovery(page,demo_records,live_server):
 login(page,demo_records,live_server,'/virtual-lab/bev/electric-motor-drive/');expect(page.locator('.status')).to_contain_text('Ready',timeout=60000);page.locator('#edward-source-mode').select_option('shared');page.locator('[data-field=duration]').fill('2');page.locator('[data-run]').click();expect(page.locator('.status')).to_contain_text('Ready',timeout=60000);page.locator('.export-options').evaluate('e=>e.open=true')
 with page.expect_download() as dl:page.get_by_role('button',name='Download run metadata (JSON)',exact=True).click()
 r=json.loads(Path(dl.value.path()).read_text());assert r['sharedBattery']['finalState']['soc']<.5;assert r['sharedBattery']['finalState']['t_s']==2;assert r['solver']['nativeExecution'] is False;assert r['runId'];page.screenshot(path=str(OUT/'edward-shared.png'),full_page=True)
 page.locator('#edward-source-mode').select_option('standalone');page.locator('[data-run]').click();expect(page.locator('.status')).to_contain_text('Ready',timeout=60000)


def test_fcev_timeout_and_diesel_deficit_withhold_savings(page,demo_records,live_server):
 from apps.core.fcev_market import seed_book
 page.route('**/virtual-lab/fcev/market-prices/',lambda r:r.fulfill(json=seed_book()))
 login(page,demo_records,live_server,'/virtual-lab/fcev/fuel-cell-battery-diesel/')
 page.locator('#bless-advanced').evaluate('e=>e.open=true');page.locator('#bless-tab-study').click();page.locator('#bless-duration').fill('600');page.locator('#bless-diesel-loaded').fill('1');page.locator('#bless-run').click();expect(page.locator('#bless-status')).to_contain_text('Calculation complete',timeout=30000)
 expect(page.locator('#bless-eligibility')).to_contain_text('Study cost saving eligible: No');expect(page.locator('#bless-eligibility')).to_contain_text('Timeout');expect(page.locator('#bless-eligibility')).to_contain_text('Insufficient diesel')
 r=page.evaluate('FcevLab.result');assert not r['study']['eligibility']['eligible'];assert r['study']['eligibility']['rawNativeFlags']['costValid']==1;assert r['study']['eligibility']['costSavingGhs'] is None
 page.locator('#bless-bev-comparison').scroll_into_view_if_needed();page.screenshot(path=str(OUT/'fcev-incomplete.png'),full_page=True)

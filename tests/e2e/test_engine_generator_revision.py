import json
from pathlib import Path
import pytest
from playwright.sync_api import expect
from test_engine_generator_ui import open_lab,run
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]
@pytest.mark.parametrize('width',[1440,390])
def test_photos_inventory_help_graphs_and_pdf(page,demo_records,live_server,width):
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_viewport_size({'width':width,'height':1000});open_lab(page,demo_records,live_server)
 expect(page.locator('#eg-graphics')).to_contain_text('Interactive 3D ready',timeout=30000)
 expect(page.locator('#eg-assembly canvas')).to_have_count(1)
 for part in ['engine','generator','dc-link','motor','all']:
  page.locator('[data-component='+part+']').click()
  expect(page.locator('[data-component='+part+']')).to_have_attribute('aria-pressed','true')
 expect(page.locator('.module-student')).to_contain_text('Gyebi Offei Henry')
 expect(page.locator('.module-student')).to_contain_text('0125037M')
 expect(page.locator('.module-student-placeholder')).to_have_count(0)
 page.get_by_role('button',name='Explain Calculation interval',exact=True).click();expect(page.get_by_role('tooltip').filter(has_text='ten updates')).to_be_visible();page.get_by_role('button',name='Explain Calculation interval',exact=True).click();expect(page.get_by_role('tooltip').filter(has_text='ten updates')).to_be_hidden()
 page.locator('#eg-initialFuelLitres').fill('0.1');page.locator('#eg-fuelPricePerL').fill('10');run(page);expect(page.locator('#eg-fuel-budget')).to_contain_text('budget exceeded');expect(page.locator('#eg-plots > section')).to_have_count(6)
 data=page.evaluate('EngineGeneratorLab.result');assert data['summary']['fuelUsedLitres']==pytest.approx(data['summary']['totalFuelG']/740);assert data['summary']['fuelCost']==pytest.approx(data['summary']['fuelUsedLitres']*10);assert data['summary']['generatedEnergyKWh']==pytest.approx(.5890892584,rel=.001)
 expect(page.locator('#eg-interpretation')).to_contain_text('Whole-run conversion efficiency')
 expect(page.locator('#eg-interpretation')).to_contain_text('not a vehicle range prediction')
 page.get_by_text('Learning guide and reference evidence',exact=True).click();expect(page.locator('#eg-learning-content')).to_contain_text('Calculation interval means');link=page.get_by_role('link',name='Download complete learning guide (PDF)',exact=True);response=page.request.get(live_server.url+link.get_attribute('href'));assert response.status==200;assert response.body().startswith(b'%PDF')
 page.locator('#eg-defaults').click();page.emulate_media(reduced_motion='reduce');page.locator('#eg-live').click();assert page.locator('#eg-fuel-motion').evaluate('e=>getComputedStyle(e).animationName')=='none';page.locator('#eg-pause').click();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 dest=Path('test-results/engine-generator-revision');dest.mkdir(parents=True,exist_ok=True);page.locator('#eg-stage').screenshot(path=str(dest/f'components-{width}.png'));page.locator('#eg-plots').screenshot(path=str(dest/f'graphs-{width}.png'))
 page.add_script_tag(path='node_modules/axe-core/axe.min.js');issues=page.evaluate("async()=> (await axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations");assert not issues,issues;assert not errors,errors

def test_shared_printable_guide_contains_learning_content_without_controls(page,demo_records,live_server):
 page.context.add_init_script('window.print=()=>{window.guidePrinted=true;}')
 open_lab(page,demo_records,live_server);page.get_by_text('Learning guide and reference evidence',exact=True).click()
 with page.expect_popup() as opened:page.locator('#lab-guide-print').click()
 popup=opened.value;expect(popup.locator('body')).to_contain_text('Calculation interval means');expect(popup.locator('body')).to_contain_text('Input labels and available explanations');assert popup.locator('button,input,select,textarea,[role=tooltip]').count()==0;assert popup.evaluate('window.guidePrinted') is True
 popup.close()

@pytest.mark.parametrize('width',[768])
def test_assembly_clock_replay_budget_and_idle_visibility(page,demo_records,live_server,width):
 page.set_viewport_size({'width':width,'height':1000});open_lab(page,demo_records,live_server)
 expect(page.locator('#eg-graphics')).to_contain_text('Interactive 3D ready',timeout=30000)
 page.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
 expect(page.locator('#eg-status')).to_contain_text('Ready')
 page.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true})")
 page.locator('#eg-step').click();assert page.evaluate('EngineGeneratorLab.sample.timeS')==.1
 assert len(page.evaluate('EngineGeneratorLab.result.samples'))==2
 page.locator('#eg-initialFuelLitres').fill('0');run(page)
 expect(page.locator('#eg-fuel-budget')).to_contain_text('hypothetical')
 expect(page.locator('#eg-report-warning')).to_contain_text('hypothetical')
 expect(page.locator('#eg-cluster')).to_contain_text('FUEL DEFICIT')
 before=page.evaluate('JSON.stringify(EngineGeneratorLab.result.samples)')
 page.locator('#eg-speed').select_option('60');page.locator('#eg-replay').click();page.wait_for_timeout(400);page.locator('#eg-pause').click()
 snapshot=page.locator('#eg-assembly').get_attribute('data-angle');page.wait_for_timeout(250)
 assert page.locator('#eg-assembly').get_attribute('data-angle')==snapshot
 assert page.evaluate('JSON.stringify(EngineGeneratorLab.result.samples)')==before
 page.locator('#eg-cursor').fill('1200');expect(page.locator('#eg-time')).to_contain_text('120 s')
 page.locator('#eg-reset').click();assert page.evaluate('EngineGeneratorLab.sample.timeS')==0
 page.locator('#eg-preset').select_option('off');page.locator('#eg-load-preset').click();run(page)
 expect(page.locator('#eg-summary')).to_contain_text('N/A · no fuel input')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

def test_graphics_failure_keeps_numerical_experiment(page,demo_records,live_server):
 page.add_init_script("const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args)}")
 open_lab(page,demo_records,live_server);expect(page.locator('#eg-graphics')).to_contain_text('3D unavailable')
 run(page);assert page.evaluate('EngineGeneratorLab.result.summary.generatedEnergyKWh')==pytest.approx(.589089,abs=.00001)

def test_five_documented_scenarios_in_browser(page,demo_records,live_server):
 open_lab(page,demo_records,live_server)
 for name,energy,unmet,peak in [('baseline',.589089,.015908,22.5),('limited',.491925,1.008075,15),('support',.782778,.011354,28.5),('pulse',.581972,.055228,25.2),('off',0,.6,0)]:
  page.locator('#eg-preset').select_option(name);page.locator('#eg-load-preset').click();run(page)
  r=page.evaluate('EngineGeneratorLab.result');o=page.evaluate('EngineGeneratorLab.sample')
  folder = Path('test-results/engine-generator')
  folder.mkdir(parents=True,exist_ok=True)
  (folder/f'{name}-browser.json').write_text(json.dumps(r))
  assert r['summary']['generatedEnergyKWh']==pytest.approx(energy,abs=.00001)
  assert r['summary']['shortfallEnergyKWh']==pytest.approx(unmet,abs=.00001)
  assert r['summary']['maximumGeneratorPowerKW']==pytest.approx(peak,abs=.01)
  if name=='limited':expect(page.locator('#eg-decision')).to_contain_text('LIMITED')
  if name=='support':
   assert o['batterySocPct']==20 and o['socSupportKW']==6
   assert o['generatorPowerKW']-o['demandKW']==pytest.approx(5.53,abs=.01)
   expect(page.locator('#eg-overlay')).to_contain_text('Surplus at DC link 5.53')
  if name=='off':expect(page.locator('#eg-summary')).to_contain_text('N/A · no fuel input')

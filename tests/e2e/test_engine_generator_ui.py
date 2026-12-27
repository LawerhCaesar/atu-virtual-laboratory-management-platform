import csv
import json
from pathlib import Path
import pytest
from playwright.sync_api import expect
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]
DEST=Path('test-results/engine-generator')

def open_lab(page,demo_records,live_server):
    page.goto(live_server.url+'/accounts/login/')
    page.get_by_label('Email address or index number',exact=True).fill(demo_records['student'].email)
    page.get_by_label('Password',exact=True).fill('DemoPass!742')
    page.get_by_role('button',name='Sign in',exact=True).click()
    page.goto(live_server.url+'/virtual-lab/hev/engine-generator/')
    expect(page.locator('#tour-title')).to_contain_text('Engine–Generator')
    page.get_by_role('button',name='Close module guide',exact=True).click()

def run(page):
    page.locator('#eg-run').click();expect(page.locator('#eg-status')).to_contain_text('Complete',timeout=30000)

def test_engine_generator_reference_exports_maps_and_validation(page,demo_records,live_server):
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));open_lab(page,demo_records,live_server);run(page)
    expect(page.locator('#eg-status')).to_contain_text('1201 samples')
    expect(page.locator('#eg-summary')).to_contain_text('0.589089')
    with page.expect_download() as dl:page.locator('#eg-json').click()
    r=json.loads(Path(dl.value.path()).read_text());assert len(r['samples'])==1201
    assert r['summary']['totalFuelG']==pytest.approx(157.4593831)
    with page.expect_download() as dl:page.locator('#eg-csv').click()
    assert Path(dl.value.path()).read_text().startswith('# metadata,')
    with page.expect_download() as dl:page.locator('#eg-save').click()
    scenario=Path(dl.value.path()).read_bytes()
    page.locator('#eg-meanLoadKW').fill('25');expect(page.locator('#eg-status')).to_contain_text('new run')
    page.locator('#eg-import').set_input_files({'name':'scenario.json','mimeType':'application/json','buffer':scenario})
    expect(page.locator('#eg-meanLoadKW')).to_have_value('18')
    page.locator('#eg-cursor').fill('0');assert 'P_gen_kW' in page.locator('#eg-payload').input_value()
    page.locator('#eg-meanLoadKW').fill('');expect(page.locator('#eg-error')).to_be_visible();expect(page.locator('#eg-run')).to_be_disabled()
    page.locator('#eg-meanLoadKW').fill('18');expect(page.locator('#eg-run')).to_be_enabled()
    page.locator('#eg-maps summary').click();m=r['maps'];m['generatorEfficiency'][0]=2
    page.locator('#eg-map-json').fill(json.dumps(m));page.locator('#eg-apply-maps').click()
    expect(page.locator('#eg-error')).to_contain_text('between 0 and 1')
    page.locator('#eg-reset-maps').click();expect(page.locator('#eg-error')).to_be_hidden()
    run(page);page.locator('#eg-zoom').select_option('10')
    with page.expect_download() as dl:page.get_by_role('button',name='Export Power SVG',exact=True).click()
    svg=Path(dl.value.path()).read_text();assert 'modelVersion' in svg and '<path' in svg
    assert not errors

def test_engine_generator_live_pause_and_hidden(page,demo_records,live_server):
    open_lab(page,demo_records,live_server);page.clock.install();page.locator('#eg-live').click();page.clock.run_for(2200)
    page.locator('#eg-pause').click();status=page.locator('#eg-status').inner_text();page.clock.run_for(2000);assert page.locator('#eg-status').inner_text()==status
    page.locator('#eg-live').click();page.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('#eg-status')).to_contain_text('tab was hidden')
    page.locator('#eg-reset').click();expect(page.locator('#eg-status')).to_contain_text('0 / 120 s · 1 samples')

@pytest.mark.parametrize('width',[1440,390])
def test_engine_generator_visual_and_accessibility(page,demo_records,live_server,width):
    page.set_viewport_size({'width':width,'height':1050});open_lab(page,demo_records,live_server);run(page);DEST.mkdir(parents=True,exist_ok=True)
    page.screenshot(path=str(DEST/f'baseline-{width}.png'),full_page=True)
    page.locator('#eg-preset').select_option('limited');page.locator('#eg-load-preset').click();run(page)
    expect(page.locator('#eg-limits')).to_contain_text('30 kW')
    page.locator('#eg-stage').screenshot(path=str(DEST/f'limited-{width}.png'))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.emulate_media(reduced_motion='reduce');page.locator('#eg-defaults').click();page.locator('#eg-live').click()
    assert page.locator('#eg-fuel-motion').evaluate('e=>getComputedStyle(e).animationName')=='none'
    page.locator('#eg-pause').click();page.add_script_tag(path='node_modules/axe-core/axe.min.js')
    violations=page.evaluate("async()=> (await axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations")
    assert not violations,json.dumps(violations,indent=2)


def test_engine_generator_preview(browser,demo_records,live_server):
    DEST.mkdir(parents=True,exist_ok=True)
    context=browser.new_context(viewport={'width':1440,'height':1050},record_video_dir=str(DEST/'video'),record_video_size={'width':1440,'height':1050})
    page=context.new_page()
    try:
        open_lab(page,demo_records,live_server)
        page.locator('#eg-speed').select_option('10');page.locator('#eg-live').click()
        page.locator('#eg-stage').scroll_into_view_if_needed();page.wait_for_timeout(4000)
        page.locator('#eg-pause').click();page.locator('#eg-stage').screenshot(path=str(DEST/'flow-desktop.png'))
        page.locator('#eg-preset').select_option('limited');page.locator('#eg-load-preset').click()
        page.locator('#eg-live').click();page.locator('#eg-stage').scroll_into_view_if_needed();page.wait_for_timeout(3000)
        page.locator('#eg-pause').click();page.locator('#eg-reset').click();page.wait_for_timeout(500);page.set_viewport_size({'width':390,'height':844});page.locator('#eg-stage').scroll_into_view_if_needed();page.screenshot(path=str(DEST/'mobile-assembly.png'));page.wait_for_timeout(800);video=page.video
    finally:context.close()
    video.save_as(str(DEST/'engine-generator-preview.webm'))


def test_generator_ramp_replay_and_report(page, demo_records, live_server):
    open_lab(page, demo_records, live_server)
    DEST.mkdir(parents=True, exist_ok=True)
    page.evaluate("window.print=()=>{window.printRequested=true}")
    def export(name):
        run(page)
        with page.expect_download() as dl:
            page.click('#eg-json')
        path = DEST / (name + '.json')
        dl.value.save_as(path)
        data = json.loads(path.read_text())
        assert data['completed'] and len(data['samples']) == 1201
        return data

    reference = export('reference')
    assert reference['timingMode'] == 'elapsed'
    assert reference['modelVersion'] == '1.2.0'
    for t, kw in [(1,0),(1.1,.8),(2,8)]:
        point = next(s for s in reference['samples'] if s['timeS'] == t)
        assert point['generatorPowerKW'] == pytest.approx(kw)
    page.locator('#eg-cursor').fill('20')
    page.click('#eg-print')
    assert page.evaluate('window.printRequested')
    page.pdf(path=DEST/'reference.pdf',format='A4',print_background=True)
    page.click('#eg-advanced summary')
    page.fill('#eg-commandDelayS','2')
    delayed = export('delay2')
    assert [s['generatorPowerKW'] for s in delayed['samples'][19:22]] == pytest.approx([0,0,.8])
    old = {k:reference[k] for k in ('inputs','settings','maps')}
    old.update(schemaVersion=1,modelVersion='1.1.0')
    page.locator('#eg-import').set_input_files({'name':'old.json','mimeType':'application/json','buffer':json.dumps(old).encode()})
    expect(page.locator('#eg-timing')).to_have_value('legacy')
    legacy = export('legacy')
    assert legacy['samples'][10]['generatorPowerKW'] == pytest.approx(.8)
    assert legacy['summary']['generatedEnergyKWh'] == pytest.approx(.5896190751)
    page.select_option('#eg-timing','elapsed')
    expect(page.locator('#eg-status')).to_contain_text('new run')
    page.select_option('#eg-profile','3')
    for field,value in [('meanLoadKW',22),('batterySocPct',47),('generatorRatingKW',35),
                        ('simulationDurationS',60),('initialFuelLitres',13),('fuelPricePerL',15),
                        ('commandDelayS',2),('rampUpKWPerS',7),('fuelDensityKgPerL',.75)]:
        page.fill('#eg-'+field,str(value))
    def download(button, filename):
        with page.expect_download() as dl:
            page.click('#eg-'+button)
        path = DEST / filename
        dl.value.save_as(path)
        return path.read_bytes()

    def canonical(raw):
        data = json.loads(raw)
        del data['generatedAt']
        return json.dumps(data, sort_keys=True)

    def check_initial(expected):
        actual = page.evaluate('EngineGeneratorLab.result')
        for group in ('inputs','settings','maps','timingMode'):
            assert actual[group] == expected[group]
        assert len(actual['samples']) == 1 and not actual['completed']
        assert actual['samples'][0]['timeS'] == actual['summary']['generatedEnergyKWh'] == 0
        for key, value in {**expected['inputs'], **expected['settings']}.items():
            if key == 'enabled':
                assert page.is_checked('#eg-enabled') == value
            else:
                selector = '#eg-profile' if key == 'demandProfileId' else '#eg-'+key
                assert float(page.input_value(selector)) == value
        assert json.loads(page.input_value('#eg-map-json')) == expected['maps']

    run(page)
    custom = download('json','custom.json')
    assert len(json.loads(custom)['samples']) == 601
    scenario = download('save','scenario.json')
    original = download('csv','custom.csv')
    page.pdf(path=DEST/'custom.pdf',format='A4',print_background=True)
    with page.expect_navigation():
        page.click('#lab-master-reset')
    expect(page.locator('#eg-status')).to_contain_text('Ready')
    check_initial(reference)
    page.locator('#eg-import').set_input_files({'name':'custom.json','mimeType':'application/json','buffer':scenario})
    expect(page.locator('#eg-status')).to_contain_text('Scenario imported')
    check_initial(json.loads(scenario))
    assert canonical(download('save','restored-scenario.json')) == canonical(scenario)
    run(page)
    assert canonical(download('json','restored.json')) == canonical(custom)
    restored = download('csv','restored.csv')
    rows = list(csv.reader(original.decode().splitlines()[1:]))
    assert len(rows) == 602 and all(len(row) == 40 for row in rows)
    assert original.splitlines()[1:] == restored.splitlines()[1:]
    invalid = json.loads(scenario)
    invalid['inputs']['batterySocPct'] = 101
    incomplete = json.loads(scenario)
    del incomplete['settings']['commandDelayS']
    for raw,reason in [(b'{','JSON'),(json.dumps(invalid).encode(),'SOC'),
                       (json.dumps(incomplete).encode(),'commandDelayS')]:
        page.locator('#eg-import').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':raw})
        expect(page.locator('#eg-error')).to_be_visible()
        expect(page.locator('#eg-error')).to_contain_text(reason)
        assert canonical(page.evaluate('JSON.stringify(EngineGeneratorLab.result)')) == canonical(custom)
        expect(page.locator('#eg-run')).to_be_enabled()

    run(page)
    assert canonical(page.evaluate('JSON.stringify(EngineGeneratorLab.result)')) == canonical(custom)
    expect(page.locator('#eg-error')).to_be_hidden()


def test_recovered_l9_profiles(page, demo_records, live_server):
    """Original shared R2024b package, Expected_L9_Summary.csv (reference calculations)."""
    open_lab(page, demo_records, live_server)
    DEST.mkdir(parents=True, exist_ok=True)
    page.click('#eg-advanced summary')
    with Path('docs/reference/engine-generator/Expected_L9_Summary.csv').open() as data:
        cases = list(csv.DictReader(data))
    assert len(cases) == 9
    for row in cases:
        page.fill('#eg-meanLoadKW', row['Mean_Load_kW'])
        page.fill('#eg-batterySocPct', row['SOC_pct'])
        page.fill('#eg-generatorRatingKW', row['Generator_Rating_kW'])
        page.select_option('#eg-profile', row['Profile_ID'])
        for mode in ('legacy', 'elapsed'):
            page.select_option('#eg-timing', mode)
            run(page)
            result = page.evaluate('EngineGeneratorLab.result')
            (DEST / f"L{row['Case']}-{mode}.json").write_text(json.dumps(result))
            assert result['timingMode'] == mode and len(result['samples']) == 1201
            assert result['summary']['maximumAbsoluteEnergyResidualKW'] < 1e-9
            if mode == 'legacy':
                for key, column in [('generatedEnergyKWh','E_Generated_kWh'),
                                    ('totalFuelG','Fuel_Total_g'),
                                    ('shortfallEnergyKWh','E_Shortfall_kWh')]:
                    assert result['summary'][key] == pytest.approx(float(row[column]),abs=1e-8)

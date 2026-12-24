import json
from pathlib import Path
import pytest
from playwright.sync_api import expect

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]

def open_module(page, demo_records, live_server, events=False):
    page.goto(live_server.url + '/accounts/login/')
    page.get_by_label('Email address or index number', exact=True).fill(demo_records['student'].email)
    page.get_by_label('Password', exact=True).fill('DemoPass!742')
    page.get_by_role('button', name='Sign in', exact=True).click()
    page.get_by_role('link', name='Virtual laboratory', exact=True).click()
    page.get_by_role('link', name='Enter HEV environment', exact=True).click()
    page.get_by_role('link', name='Open 12 V Micro-Hybrid Stop-Start', exact=True).click()
    expect(page.locator('#ev-panel')).to_be_visible()
    if events: return
    page.locator('#ev-mode').select_option('comparison')
    expect(page.locator('#micro-status')).to_have_text('Automatic stop permitted')

def test_default_inhibits_export_and_reset(page, demo_records, live_server):
    open_module(page,demo_records,live_server)
    expect(page.locator('[data-micro-output="fuelSavedG"]')).to_have_text('1.46')
    expect(page.locator('[data-micro-output="breakEvenStopTimeS"]')).to_have_text('5.82')
    page.get_by_role('button',name='Save scenario for comparison').click()
    page.get_by_label('Stop duration (s)',exact=True).fill('3')
    expect(page.locator('#micro-reason')).to_contain_text('Code 4')
    expect(page.locator('[data-micro-output="fuelSavedG"]')).to_have_text('0.00')
    page.get_by_role('button',name='Play',exact=True).click()
    page.wait_for_timeout(4800)
    expect(page.locator('#micro-engine')).to_have_text('Engine ON')
    page.get_by_role('button',name='Pause',exact=True).click()
    page.get_by_role('button',name='Save scenario for comparison').click()
    expect(page.locator('#micro-comparison')).to_contain_text('4')
    with page.expect_download() as dl: page.get_by_role('button',name='Export JSON').click()
    payload=json.loads(Path(dl.value.path()).read_text()); assert payload['outputs']['inhibitCode']==4
    page.get_by_role('button',name='Reset to approved defaults').click()
    expect(page.locator('#micro-reason')).to_contain_text('Code 0')
    page.get_by_label('Number of stops (count)',exact=True).fill('1.5')
    expect(page.locator('#micro-error')).to_contain_text('integer')
    expect(page.get_by_role('button',name='Export JSON')).to_be_disabled()

@pytest.mark.parametrize('width',[1280,390])
def test_responsive_and_accessible(page,demo_records,live_server,width):
    page.set_viewport_size({'width':width,'height':900}); page.emulate_media(reduced_motion='reduce')
    open_module(page,demo_records,live_server)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.add_script_tag(path='node_modules/axe-core/axe.min.js')
    report=page.evaluate("async () => await axe.run(document.querySelector('main'), {runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})")
    assert not report['violations'], json.dumps(report['violations'],indent=2)
    dest=Path('test-results/micro-hybrid');dest.mkdir(parents=True,exist_ok=True)
    page.locator('#micro-animation-title').scroll_into_view_if_needed();page.wait_for_timeout(500);page.screenshot(path=str(dest/f'default-{width}.png'))
    page.locator('.micro-scene:visible').screenshot(path=str(dest/f'scene-{width}.png'))
    page.get_by_label('Accessory load (W)',exact=True).fill('1000')
    expect(page.locator('#micro-reason')).to_contain_text('Code 7')
    page.locator('#micro-decision').scroll_into_view_if_needed();page.screenshot(path=str(dest/f'inhibited-{width}.png'))

def test_cluster_controls_inventory_and_help(page,demo_records,live_server):
    errors=[]
    page.emulate_media(reduced_motion='reduce')
    page.on('pageerror',lambda error:errors.append(str(error)))
    open_module(page,demo_records,live_server)
    page.get_by_role('button',name='Skip tour',exact=True).click() if page.get_by_role('button',name='Skip tour',exact=True).count() else None
    cluster=page.locator('#micro-cluster .micro-cluster-svg')
    expect(cluster).to_have_attribute('data-ready','true')
    page.locator('#micro-next').click()
    expect(cluster).to_have_attribute('data-engine','on')
    expect(cluster).to_have_attribute('data-speed','30')
    assert page.evaluate("async()=>{const img=new Image();img.src=document.querySelector('.micro-cluster-svg image').getAttribute('href');await img.decode();return img.naturalWidth>1000;}")
    page.locator('#micro-next').click();page.locator('#micro-next').click()
    expect(cluster).to_have_attribute('data-engine','off');expect(cluster).to_have_attribute('data-rpm','0')
    page.locator('#micro-next').click()
    expect(cluster).to_have_attribute('data-starter','true');expect(page.locator('#micro-engine')).to_have_text('Engine STARTING')
    page.locator('.micro-scene:visible').screenshot(path='test-results/micro-hybrid/starter-cluster.png')
    page.locator('#micro-next').click();expect(cluster).to_have_attribute('data-engine','on')
    baseline=page.evaluate('window.MicroHybridLab.result.fuelSavedG')
    page.locator('#micro-input-initialFuelL').fill('10')
    assert page.evaluate('window.MicroHybridLab.result.fuelSavedG')==baseline
    button=page.get_by_role('button',name='Explain Fuel currently in tank',exact=True)
    button.click();expect(button).to_have_attribute('aria-expanded','true');button.click();expect(button).to_have_attribute('aria-expanded','false')
    page.locator('#micro-consumers summary').click();page.locator('#micro-ac').check()
    expect(page.locator('#micro-input-accessoryLoadW')).to_have_value('900');expect(page.locator('#micro-reason')).to_contain_text('Code 7')
    page.locator('#micro-input-accessoryLoadW').fill('400');expect(page.locator('#micro-component-mode')).not_to_be_checked()
    expect(page.locator('#micro-cluster-indicators')).to_contain_text('Unspecified')
    page.locator('#micro-reset').click()
    expect(page.locator('#micro-input-initialFuelL')).to_have_value('20')
    page.locator('#micro-learning-guide > summary').click()
    link=page.get_by_role('link',name='Download complete learning guide (PDF)')
    response=page.request.get(live_server.url+link.get_attribute('href'));assert response.status==200;assert response.body().startswith(b'%PDF')
    with page.expect_download() as dl:page.locator('#micro-export').click()
    payload=json.loads(Path(dl.value.path()).read_text());assert payload['presentation']['displayCues']['movingSpeedKmh']==30
    page.locator('#micro-input-initialFuelL').fill('60');expect(cluster).to_have_attribute('data-valid','false')
    expect(page.locator('#micro-next')).to_be_disabled()
    assert not errors

def test_event_controller(page,demo_records,live_server):
    open_module(page,demo_records,live_server)
    page.locator('#tour-close').click()
    page.locator('#ev-mode').select_option('events')
    page.locator('#micro-input-initialSocPct').fill('60')
    expect(page.locator('#ev-summary')).to_contain_text('0 restarts')
    page.locator('#micro-input-initialSocPct').fill('85')
    page.locator('#micro-input-accessoryLoadW').fill('500')
    page.locator('#ev-mixed').click()
    expect(page.locator('#ev-summary')).to_contain_text('3 restarts')
    page.locator('#ev-jump').select_option(index=4)
    expect(page.locator('#ev-reading')).to_contain_text('Stop 4')
    dest=Path('review-evidence/hev-followups/after')
    dest.mkdir(parents=True,exist_ok=True)
    page.locator('#ev-output').screenshot(path=str(dest/'event.png'))
    with page.expect_download() as dl:
        page.locator('#ev-export').click()
    dl.value.save_as(dest/'micro-events.json')
    assert json.loads((dest/'micro-events.json').read_text())['summary']['offTimeS']==52
    page.locator('#ev-rows [name=changeS]').last.fill('10')
    page.locator('#ev-rows [name=change]').last.select_option('load')
    for action in ['click', 'keyboard']:
        with page.expect_download(timeout=5000) as download:
            button = page.locator('#ev-export')
            if action == 'click':
                button.click()
            else:
                button.press('Enter')
        data = json.loads(Path(download.value.path()).read_text())
        assert data['events'][0]['state'] == 'Running'
        assert data['summary']['offTimeS'] == 32
    page.locator('#ev-play').click()
    expect(page.locator('#ev-play')).to_have_text('Pause trace')
    page.locator('#ev-play').click()
    page.set_viewport_size({'width':390,'height':950})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.add_script_tag(path='node_modules/axe-core/axe.min.js')
    issues=page.evaluate("async()=> (await axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations")
    assert not issues,issues


@pytest.mark.parametrize('width,motion', [(1440, 'no-preference'), (390, 'reduce')])
def test_ready_cluster(page, demo_records, live_server, width, motion):
    page.set_viewport_size({'width': width, 'height': 950})
    page.emulate_media(reduced_motion=motion)
    open_module(page, demo_records, live_server, events=True)
    page.locator('#tour-close').click()
    dest = Path('review-evidence/abass-cluster')
    dest.mkdir(parents=True, exist_ok=True)

    def ready(mode, shot=None):
        svg = page.locator(f'#{mode}-cluster svg')
        expect(svg).to_be_visible()
        assert svg.evaluate("""s => {
          const d=s.dataset;
          return [d.ready,d.speed,d.rpm,d.engine,d.starter,
            ...Array.from(s.querySelectorAll('.micro-cluster-needle'), n=>{
              const m=new DOMMatrix(getComputedStyle(n).transform);
              return Math.round(Math.atan2(m.b,m.a)*180/Math.PI);
            })];
        }""") == ['true','0','0','off','false',135,135]
        expect(svg.locator('text[font-size="32"]')).to_have_text(['0','0'])
        if shot:
            svg.evaluate("s => s.scrollIntoView({block:'center',behavior:'instant'})")
            svg.screenshot(path=str(dest / f'{mode}-{shot}-{width}.png'))

    ready('ev', 'entry')
    with page.context.new_page() as initial:
        initial.route('**/micro-hybrid/ui*.mjs*', lambda route: route.abort())
        initial.goto(page.url)
        expect(initial.locator('#ev-cluster svg')).to_have_attribute(
            'aria-label', 'Ready · 0 km/h · 0 rpm · Engine OFF · Starter inactive'
        )
    page.reload()
    ready('ev')
    ev = page.locator('#ev-cluster svg')
    page.click('#ev-next')
    expect(ev).to_have_attribute('data-rpm','800')
    page.click('#ev-prev')
    ready('ev')
    page.locator('#ev-rows input[name=speedKmh]').first.fill('40')
    ready('ev')
    page.click('#ev-play')
    expect(ev).to_have_attribute('data-speed','40')
    page.click('#micro-reset')
    ready('ev')
    page.wait_for_timeout(600)
    ready('ev','reset')
    page.click('#ev-play')
    page.select_option('#ev-mode','comparison')
    ready('micro','entry')
    page.click('#micro-display-settings summary')
    for key, value in [('movingSpeedKmh','40'),('movingRpm','1800')]:
        page.fill(f'[data-display-key={key}]',value)
    ready('micro')
    svg = page.locator('#micro-cluster svg')
    page.click('#micro-play')
    expect(svg).to_have_attribute('data-speed','40')
    expect(svg).to_have_attribute('data-rpm','1800')
    page.click('#micro-pause')
    page.wait_for_timeout(1600)
    expect(svg).to_have_attribute('data-speed','40')
    page.click('#micro-back')
    ready('micro')
    page.click('#micro-play')
    page.click('#micro-reset')
    ready('micro')
    page.wait_for_timeout(1600)
    ready('micro','reset')
    for speed, rpm in [('30','1500'),('0','800'),('0','0'),('0','220')]:
        page.click('#micro-next')
        expect(svg).to_have_attribute('data-speed',speed)
        expect(svg).to_have_attribute('data-rpm',rpm)
    expect(svg).to_have_attribute('data-starter','true')
    page.click('#micro-reset')
    ready('micro')
    page.click('#micro-replay')
    with page.expect_navigation():
        page.click('#lab-master-reset')
    ready('ev')
    page.wait_for_timeout(1600)
    ready('ev')

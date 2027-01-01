"""Measure the signed-in lab, including its real slotted controls."""
import json
import os
from pathlib import Path

import pytest

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]
SIZES = [
    (1280,610),(1280,609),(1280,580),(1093,537),(901,480),(1024,470),
    (1280,479),(1366,640),(1600,810),(1366,768),(1366,650),(1024,520),
    (1024,480),(960,490),(915,500),(1152,512),(1366,540),(1440,810),
    (1517,654),(1536,731),(1920,930),(1210,623),(1280,720),(1024,768),
]
VIEWS = ['engine','circuit','wheels','condition','can','scope','fault','components']
MEASURE = """async ([view, open]) => {
 const host = document.querySelector("#yl-signals");
 const root = host.shadowRoot, el = s => root.querySelector(s) || host.querySelector(s);
 if (el('#inputs').hidden === open) el('#advanced').click();
 const tab = el('#tabs [data-view="'+view+'"]');
 if(tab) tab.click();
 else {el('#more').value=view; el('#more').dispatchEvent(new Event('change',{bubbles:true}))}
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const rect=s=>el(s).getBoundingClientRect(), doc=document.documentElement;
 const bounds=s=>{let b=rect(s);return [b.x,b.y,b.width,b.height].map(Math.round)};
 const controls=['#yp-hold','#yp-listen','#stop','#reset','#advanced','#guide','[slot=test]','#wave','#command','#status','#tabs'];
 if(open) controls.push('#close');
 const bad=controls.filter(s=>{
   let b=rect(s);
   return !b.width || !b.height || b.top<0 || b.bottom>innerHeight+1 || b.left<0 || b.right>innerWidth+1 ||
    (open && s!=='#close' && rect('#inputs').bottom>b.top && rect('#inputs').top<b.bottom && rect('#inputs').right>b.left);
 });
 return {view:el('#atu-shaft-lab').dataset.screen,open:!el('#inputs').hidden,
   doc:[doc.scrollWidth,doc.scrollHeight],desk:bounds('.desk'),actions:bounds('#actions'),bad,
   paired:Math.abs(rect('#yp-hold').top-rect('.voice').top)<2,top:scrollY,
   extra:['.area','#actions','.voice','#yp-hold','#engSide','.strip','#tabs','.head'].filter(s=>el(s)?.offsetWidth)
    .map(s=>[s,el(s).scrollWidth-el(s).clientWidth,el(s).scrollHeight-el(s).clientHeight]).filter(a=>a[1]>1||a[2]>1)};
}"""


def measure(page, folder):
    folder.mkdir(parents=True, exist_ok=True)
    host = page.locator('#yl-signals')
    host.locator('#powertrain').wait_for()
    rows, failures = [], []
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        for opened in (False,True):
            for view in VIEWS:
                m = page.evaluate(MEASURE,[view,opened])
                rows.append([w,h,m])
                if (m['view'] != view or m['open'] != opened or m['bad'] or m['top']
                        or not m['paired'] or abs(m['doc'][0]-w)>1 or abs(m['doc'][1]-h)>1
                        or (view=='engine' and any(a[0]=='.area' for a in m['extra']))):
                    failures.append(rows[-1])
                if view=='engine' and ((w,h) in SIZES[:4] or w in (901,1152)) and (not opened or w==1152):
                    page.screenshot(path=folder/f'{w}-{h}-{opened}.png',full_page=True)
        (folder/'results.json').write_text(json.dumps(rows))
    assert not failures, (len(failures), failures[:2])


def test_laptop_layout(page, demo_records, live_server, settings):
    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    page.goto(live_server.url+'/accounts/login/')
    page.locator('#id_username').fill(demo_records['student'].email)
    page.locator('#id_password').fill('DemoPass!742')
    page.get_by_role('button', name='Sign in', exact=True).click()
    page.goto(live_server.url+'/virtual-lab/ice/authenticated-engine-starting/')
    page.locator('#tour-close').click()
    measure(page,Path(os.getenv('LAYOUT_REPORT','test-results/yankson-adaptive')))


def test_resize_controls(page, demo_records, live_server, settings):
    from test_yankson_signals import open_signals
    from test_yankson_practical import contact, result

    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    page.set_viewport_size({'width':1093,'height':537})
    open_signals(page, demo_records, live_server)
    host = page.locator('#yl-signals')
    host.locator('#advanced').click()
    panel = host.locator('#inputs')
    page.locator('#ys-input-width').fill('600')
    assert panel.evaluate(
        "e=>e.getBoundingClientRect().bottom<=e.getRootNode().querySelector('#actions').getBoundingClientRect().top")
    page.mouse.move(120,240)
    page.mouse.wheel(0,640)
    page.wait_for_timeout(300)
    assert panel.evaluate('e=>e.scrollTop') > 0
    assert page.evaluate('scrollY') == 0
    assert host.locator('#close').evaluate("e=>e.getRootNode().elementFromPoint(e.getBoundingClientRect().x+4,e.getBoundingClientRect().y+4).closest('#close')===e")
    phrase = 'please start the virtual laboratory engine for this demonstration'
    page.locator('#yp-command').fill(phrase)
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('#yp-test-phrase').dispatch_event('click')
    result(page,phrase)
    page.locator('#yp-save').dispatch_event('click')
    host.locator('#close').press('Enter')
    assert host.locator('#advanced').evaluate('e=>e.getRootNode().activeElement===e')
    assert phrase in host.locator('#command').inner_text()
    page.locator('#yp-practice').evaluate('e=>{if(!e.checked)e.click()}')
    contact(page,440)
    page.locator('#yp-listen').dispatch_event('click')
    page.clock.run_for(150)
    page.set_viewport_size({'width':1024,'height':480})
    assert page.evaluate('document.documentElement.scrollHeight===480 && !scrollY')
    page.evaluate("recognizers.at(-1).onerror({error:'no-speech'})")
    page.clock.run_for(100)
    assert page.evaluate('!YanksonLab.row[3] && !scrollY && document.documentElement.scrollHeight===480')
    host.locator('.head #reset').dispatch_event('click')
    contact(page,1700)
    page.clock.run_for(3500)
    assert page.evaluate('YanksonLab.row[1]===3')
    before = page.evaluate('YanksonLab.row')
    for w,h in [(1280,610),(1280,609),(1093,537),(901,480)]:
        page.set_viewport_size({'width':w,'height':h})
        assert page.evaluate('YanksonLab.row') == before
        assert page.evaluate('!scrollY && document.documentElement.scrollHeight===innerHeight')
    page.clock.run_for(100)
    assert page.evaluate('YanksonLab.row[0]') > before[0]

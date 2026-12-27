from pathlib import Path
import pytest
from playwright.sync_api import expect
from test_yankson_practical import freeze_lab_clock,contact,MOCK
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]
def test_learning(page,demo_records,live_server,settings):
    settings.YANKSON_LEARNING_MODE='preview'
    folder=Path('test-results/yankson-learning')
    folder.mkdir(exist_ok=True,parents=True)
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(MOCK)
    page.goto(live_server.url+'/accounts/login/')
    page.get_by_label('Email address or index number',exact=True).fill(demo_records['lecturer'].email)
    page.get_by_label('Password',exact=True).fill('DemoPass!742')
    page.get_by_role('button',name='Sign in',exact=True).click()
    url=live_server.url+'/virtual-lab/ice/authenticated-engine-starting/'
    page.goto(url+'?learning=1')
    page.locator('#tour-close').click()
    try:
        page.locator('#yl').wait_for()
    except Exception:
        print(errors,page.locator('body').inner_text()[:450])
        raise
    loc=page.locator
    expect(loc('#ys-say-title')).to_contain_text('Hey Start')
    expect(loc('#ys-inputs')).to_be_hidden()
    for w,h in [(1440,935),(1366,768),(1024,768),(390,844),(320,740)]:
        page.set_viewport_size({'width':w,'height':h})
        loc('#yl').screenshot(path=folder/f'{w}.png')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    page.set_viewport_size({'width':1440,'height':935})
    loc('#ys-input-toggle').click()
    loc('#learning summary').first.click()
    expect(loc('#lessonPick option')).to_have_count(12)
    loc('#lessonCapture').click()
    loc('#learning summary').first.click()
    loc('#bench').click()
    loc('#m1').check()
    expect(loc('#terminalS')).to_contain_text('12.60')
    loc('#mf').uncheck()
    expect(loc('#terminalS')).to_contain_text('0.00')
    loc('#exitManual').click()
    loc('#openScope').click()
    expect(loc('#scopeSVG')).to_be_visible()
    freeze_lab_clock(page)
    page.emulate_media(reduced_motion="reduce")
    loc('#yp-practice').evaluate('el=>{if(!el.checked)el.click()}')
    for mode in ['cmp','ckp','normal']:
        loc('#reset').dispatch_event('click')
        loc('#shaft').select_option(mode)
        contact(page,1800)
        page.clock.run_for(3300)
        row=page.evaluate('YanksonLab.row')
        assert row[1]==(3 if mode=='normal' else 4),(mode,row,errors)
        assert page.evaluate('YanksonTeaching.trace().supplementary.at(-1).shaft.profile')==mode
        assert page.evaluate('YanksonLab.snapshot().rows.every(row=>row.length===28)')
        assert page.evaluate('YanksonLab.snapshot().rows[230][5]')==(0 if mode=='ckp' else 1)
        loc('#replay').dispatch_event('click')
        expect(loc('#ys-start-monitor')).to_be_hidden()
        loc('#seek').evaluate("el=>{el.value=200;el.dispatchEvent(new Event('input'))}")
        loc('#single').dispatch_event('click')
        expect(loc('#clock')).to_have_text('2.01 s')
        loc('#exit').dispatch_event('click')
    assert not errors,errors

def test_learner_rollback_and_low_graphics(page,demo_records,live_server,settings):
    settings.YANKSON_LEARNING_MODE='preview'
    page.set_default_timeout(30000)
    page.add_init_script("""const context=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name.startsWith('webgl')?null:context.call(this,name,...args)}""")
    page.add_init_script(MOCK)
    page.goto(live_server.url+'/accounts/login/')
    page.get_by_label('Email address or index number',exact=True).fill(demo_records['student'].email)
    page.get_by_label('Password',exact=True).fill('DemoPass!742')
    page.get_by_role('button',name='Sign in',exact=True).click()
    url=live_server.url+'/virtual-lab/ice/authenticated-engine-starting/?learning=1'
    page.goto(url)
    loc=page.locator
    loc('#tour-close').click()
    expect(loc('#ys-workbench')).to_be_visible()
    expect(loc('#yl-template')).to_have_count(0)
    settings.YANKSON_LEARNING_MODE='live'
    page.reload()
    expect(loc('#drive')).to_have_attribute('data-renderer','2D')
    expect(loc('#assign')).to_have_count(0)
    loc('#inspect').click()
    expect(loc('#inspect')).to_have_attribute('aria-pressed','true')
    loc('#ys-input-toggle').click()
    loc('#learning > summary').click()
    for i in range(12):
        loc('#lessonPick').select_option(str(i))
        loc('#lessonCapture').click()
        loc('#learning details').nth(1).locator('summary').click()
        feedback=set()
        for j in range(3):
            loc('#learning details select').select_option(str(j))
            loc('#lessonCheck').click()
            feedback.add(loc('#learning details [role=status]').inner_text().split()[0])
        assert feedback=={'Correct.','Review'}
    with page.expect_download() as dl:loc('#lessonSave').click()
    assert 'Observations' in Path(dl.value.path()).read_text()
    loc('#ys-input-toggle').click()
    loc('#yp-practice').check()
    freeze_lab_clock(page)
    for ms in [5510,7540,5740]:
        contact(page,450)
        page.clock.run_for(ms)
        loc('#yp-listen').dispatch_event('click')
        page.evaluate('recognizers.at(-1).onend()')
        expect(loc('#yp-contact-classification')).to_contain_text('granted')
        page.clock.run_for(10500-ms)
        expect(loc('#yp-contact-classification')).to_contain_text('Permission expired')
        assert page.evaluate('YanksonLab.row[1]')==0
    settings.YANKSON_LEARNING_MODE='off'
    page.reload()
    expect(loc('#ys-workbench')).to_be_visible()
    expect(loc('#yl-template')).to_have_count(0)

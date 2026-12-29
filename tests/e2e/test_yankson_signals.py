"""Follow-Up 02 on the course route. Inject only controller inputs, never speech evidence."""
from pathlib import Path

import pytest
from playwright.sync_api import expect

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]
URL = '/virtual-lab/ice/authenticated-engine-starting/'
VIEWS = ['engine', 'circuit', 'wheels', 'condition', 'can', 'scope', 'fault', 'components']
RUN = """() => {
 const lab=YanksonLab;
 lab.reset();
 for(let tick=1;tick<=610;tick++){
   if(tick===50)lab.contact(true,1);
   else if(tick===90)lab.contact(false);
   else if(tick===120)lab.voice(1.2,'test fixture');
   else lab.step();
 }
 return lab.snapshot().rows.length;
}"""


def test_signal_workspace(page, demo_records, live_server, settings):
    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: print(m.text[:300]) if m.type == 'error' else None)
    page.set_default_timeout(30000)
    page.goto(live_server.url + '/accounts/login/')
    page.get_by_label('Email address or index number', exact=True).fill(demo_records['student'].email)
    page.get_by_label('Password', exact=True).fill('DemoPass!742')
    page.get_by_role('button', name='Sign in', exact=True).click()
    page.goto(live_server.url + URL)
    loc = page.locator
    loc('#tour-close').click()
    host = loc('#yl-signals')
    expect(host.locator('#powertrain')).to_be_visible(timeout=15000)
    assert not errors, errors
    assert host.locator('#tabs button').all_text_contents() == ['Engine', 'Circuit', 'Trigger wheels', 'ECU signals', 'CAN data']
    expect(loc('#assign')).to_have_count(0)
    expect(loc('#ys-say-title')).to_contain_text('Hey Start')
    assert page.evaluate(RUN) == 611
    assert not errors, errors
    loc('#replay').click()
    loc('#seek').fill('306')
    host.locator('#advanced').click()
    expect(host.locator('.strip #clock')).to_contain_text('3.060')
    host.locator('#close').click()
    folder = Path('test-results/yankson-signals')
    folder.mkdir(parents=True, exist_ok=True)
    for i, view in enumerate(VIEWS):
        if i < 5:
            host.locator(f'#tabs [data-view="{view}"]').click()
        else:
            host.locator('#more').select_option(view)
        assert not errors, errors
        expect(host.locator('.strip #clock')).to_contain_text('3.060')
        host.screenshot(path=folder / f'{view}.png')
    host.locator('[data-view="condition"]').first.click()
    assert [host.locator(f'#word{i}').inner_text() for i in range(4)] == ['BB 02','5C 01','4E 13','A7 09']
    for index in (0,1,3,2):
        host.locator(f'[data-field="{index}"]').click()
        expect(host.locator('#fieldValue')).to_have_text(host.locator(f'#read{index}').inner_text())
        assert len(host.locator('#fieldBits').inner_text().replace(' ','')) == 16
    expect(host.locator('#fieldValue')).to_contain_text('494.2')
    host.locator('[data-pane=original]').click()
    expect(host.locator('#messageID')).to_contain_text('0x100')
    host.locator('#tabs [data-view=condition]').click()
    host.locator('[data-details]').click()
    host.locator('[data-ref=ckp]').click()
    expect(host.locator('#ckpInterval')).to_contain_text('60°')
    host.locator('[data-ref=cmp]').click()
    expect(host.locator('#cmpT2')).to_contain_text('index')
    host.locator('#nextCMP').click()
    host.locator('#nextCKP').click()
    assert host.locator('.strip #clock').inner_text() != '3.060 s'
    host.locator('#nextFrame').click()
    expect(host.locator('#wireAge')).to_contain_text('0 ms ago')
    for window in (90,360,180):
        host.locator(f'[data-span="{window}"]').click()
    host.locator('#edge-cmp-hall').click()
    host.locator('[data-teeth="6"]').click()
    host.locator('#tabs [data-view=wheels]').click()
    expect(host.locator('#wheel-cmp-hall')).to_have_attribute('aria-pressed','true')
    host.locator('[data-sweep=angle]').click()
    host.locator('#more').select_option('scope')
    for scale in (70,350,140):
        host.locator(f'[data-scale="{scale}"]').click()
    for w in (1024, 768, 390, 320):
        page.set_viewport_size({'width':w, 'height':940})
        host.locator('#tabs [data-view=condition]').click()
        host.screenshot(path=folder / f'{w}.png')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        host.locator('[data-field="1"]').click()
        assert host.locator('#fieldValue').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.evaluate('YanksonLab.snapshot().rows.length') == 611
    loc('#exit').click()
    page.set_viewport_size({'width':1280,'height':960})
    host.locator('#more').select_option('fault')
    for fault in ('cmp','ckp','can','ign','bad','mic','normal'):
        host.locator('#fault').select_option(fault)
        page.evaluate(RUN)
        state = page.evaluate('YanksonLab.row[1]')
        assert state == {'normal':3,'mic':1,'bad':0}.get(fault,4), (fault,state,errors[:2])
        if fault == 'mic':
            page.evaluate('for(let i=0;i<500;i++)YanksonLab.step()')
            assert page.evaluate('YanksonLab.row[1]===0 && !YanksonLab.snapshot().rows.some(row=>row[13])')
        if fault in ('can','cmp','ckp','bad'):
            host.locator('#prediction').select_option(fault)
            host.locator('#reveal').click()
            expect(host.locator('#diagnosis')).to_contain_text('Correct')
            loc('#replay').click()
            loc('#seek').fill('306')
            host.locator('#tabs [data-view=condition]').click()
            if fault == 'can':
                expect(host.locator('#wireAge')).to_contain_text('Stale')
                expect(host.locator('#ckpRPM')).not_to_have_text('— rpm')
            if fault == 'cmp':
                expect(host.locator('#word1')).to_have_text('FF FF')
                expect(host.locator('#word2')).to_have_text('FF FF')
            if fault == 'ckp':
                expect(host.locator('#ckpMethod')).to_have_text('Signal disconnected')
            if fault == 'bad':
                expect(host.locator('#wireAge')).to_have_text('ID rejected')
            loc('#exit').click()
            host.locator('#more').select_option('fault')
    assert not errors, errors
    settings.YANKSON_SIGNAL_LAB = False
    page.reload()
    expect(loc('#yl-signals')).to_have_count(0)
    expect(loc('#showEngine')).to_be_visible()


def test_live_view_changes_preserve_voice_window(page, demo_records, live_server, settings):
    from test_yankson_practical import contact, result

    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    open_signals(page, demo_records, live_server)
    host = page.locator('#yl-signals')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.locator('#yp-practice').evaluate('el=>{if(!el.checked)el.click()}')
    contact(page, 450)
    before = page.evaluate('YanksonLab.row')
    assert before[2] == 1
    for name in VIEWS[:5]:
        host.locator(f'#tabs [data-view="{name}"]').dispatch_event('click')
        assert page.evaluate('YanksonLab.row') == before
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('#yp-listen').dispatch_event('click')
    page.clock.run_for(150)
    result(page, 'hey start')
    page.clock.run_for(3500)
    assert page.evaluate('YanksonLab.row[1]') == 3
    assert page.evaluate('YanksonLab.snapshot().rows.filter(row=>row[13]).length') == 1
    assert page.evaluate('YanksonTeaching.trace().supplementary.at(-1).shaft.signals.teeth') == 4
    page.locator('#ys-reset').dispatch_event('click')
    contact(page, 350)
    page.locator('#yp-listen').dispatch_event('click')
    page.evaluate('recognizers.at(-1).onend()')
    page.clock.run_for(10300)
    expect(page.locator('#yp-contact-classification')).to_contain_text('Permission expired')
    assert page.evaluate('YanksonLab.row[1]') == 0
    assert not errors, errors


def test_signal_mobile_and_lecturer(page, demo_records, live_server, settings):
    settings.YANKSON_SIGNAL_LAB = True
    settings.YANKSON_LEARNING_MODE = 'preview'
    page.set_default_timeout(30000)
    page.emulate_media(color_scheme='dark', reduced_motion='reduce')
    page.set_viewport_size({'width':1440,'height':935})
    loc = page.locator
    page.goto(live_server.url + URL)
    assert '/accounts/login/' in page.url
    page.get_by_label('Email address or index number', exact=True).fill(demo_records['lecturer'].email)
    page.get_by_label('Password', exact=True).fill('DemoPass!742')
    page.get_by_role('button', name='Sign in', exact=True).click()
    # Sign-in already redirects to the requested experiment and opens the first-visit guide.
    page.wait_for_url('**'+URL)
    loc('#tour-close').click()
    page.goto(live_server.url+URL+'?learning=1')
    host = loc('#yl-signals')
    host.locator('#powertrain').wait_for()
    expect(loc('#assign')).to_have_count(1)
    host.locator('#advanced').click()
    loc('#ys-input-width').fill('490')
    expect(loc('#ys-width-value')).to_contain_text('490')
    loc('#bench').click()
    loc('#m1').check()
    expect(loc('#terminalS')).to_contain_text('12.60')
    loc('#mf').uncheck()
    expect(loc('#terminalS')).to_contain_text('0.00')
    loc('#exitManual').click()
    host.locator('#advanced').click()
    page.set_viewport_size({'width':1366,'height':768})
    host.locator('#tabs [data-view=circuit]').press('Enter')
    host.locator('#zoomNet').press('Space')
    expect(host.locator('#zoomNet')).to_have_attribute('aria-pressed','true')
    page.set_viewport_size({'width':320,'height':780})
    cdp = page.context.new_cdp_session(page)
    cdp.send('Emulation.setTouchEmulationEnabled', {'enabled':True, 'maxTouchPoints':5})
    for name in ('condition','can','engine'):
        target = host.locator(f'#tabs [data-view={name}]')
        target.scroll_into_view_if_needed()
        box = target.bounding_box()
        cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[
            {'x':box['x'] + box['width']/2,'y':box['y'] + box['height']/2}]})
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        expect(target).to_have_attribute('aria-pressed','true')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    expect(loc('#yp-listen')).to_be_visible()
    assert page.evaluate('!YanksonLab.snapshot().rows.some(row=>row[13])')


def test_review_display(page, demo_records, live_server, settings):
    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    folder = Path('test-results/yankson-signals')
    folder.mkdir(parents=True, exist_ok=True)
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: print(msg.text[:300]) if msg.type=='error' else None)
    page.goto(live_server.url + '/accounts/login/')
    page.get_by_label('Email address or index number', exact=True).fill(demo_records['student'].email)
    page.get_by_label('Password', exact=True).fill('DemoPass!742')
    page.get_by_role('button', name='Sign in', exact=True).click()
    page.goto(live_server.url + URL)
    page.locator('#tour-close').click()
    host = page.locator('#yl-signals')
    for w,h,x,y in [(1517,654,1447,419),(1440,935,1374,633),(1366,768,1303,513),
                    (1280,720,1221,478),(1024,768,977,513),(390,844,366,0),(320,720,296,0)]:
        page.set_viewport_size({'width':w,'height':h})
        host.locator('#powertrain').wait_for()
        expect(host.locator('#inputs')).to_be_hidden()
        page.screenshot(path=folder / f'live-{w}.png', full_page=True)
        for i,view in enumerate(VIEWS):
            if i<5:
                host.locator(f'#tabs [data-view="{view}"]').click()
            else:
                host.locator('#more').select_option(view)
            box=host.locator('.desk').bounding_box()
            doc=page.evaluate('[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
            excess=host.locator('.area').evaluate('e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]')
            assert doc[0] == w
            assert abs(box['width']-x) < 1
            if y:
                assert doc[1] == h and abs(box['height']-y) < 1.5, (view,doc,box)
                assert excess == [0,0], (w,view,excess)
                for button in ('#yp-hold','#yp-listen','#stop','.head #reset'):
                    rect = host.locator(button).bounding_box()
                    assert rect and 0 <= rect['y'] < rect['y']+rect['height'] <= h
        host.locator('#tabs [data-view="engine"]').click()
        host.locator('#advanced').click()
        page.screenshot(path=folder / f'drawer-{w}.png')
        panel = host.locator('#inputs')
        if y:
            assert abs(host.locator('.desk').bounding_box()['height']-y)<1.5
            assert panel.evaluate('e=>{e.scrollTop=e.scrollHeight;return e.scrollTop}') > 0
            assert page.evaluate('scrollY') == 0
        panel.evaluate('e=>e.scrollTop=0')
        host.locator('#close').click()
    page.set_viewport_size({'width':1517, 'height':654})
    host.locator('#guide').click()
    expect(page.locator('#ys-guide-overlay')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#ys-guide-overlay')).to_be_hidden()
    # Exercise the production analyser without requesting a real microphone in CI.
    page.evaluate("""() => {
        navigator.mediaDevices.getUserMedia=async () => {
            const ctx = new AudioContext();
            const stream = ctx.createMediaStreamDestination().stream;
            window.checkTrack=stream.getAudioTracks()[0];
            return stream;
        };
    }""")
    host.locator('#ya-mic-start').click()
    expect(host.locator('#feedback')).to_contain_text('Live microphone')
    host.locator('#ya-mic-stop').click()
    assert page.evaluate("checkTrack.readyState === 'ended' && YanksonLab.row[1] === 0")
    host.locator('#advanced').click()
    host.locator('#yp-practice').check()
    host.locator('#advanced').click()
    expect(host.locator('#yp-hold')).to_contain_text('Practice identity')
    host.locator('#yp-hold').focus()
    page.keyboard.down('Space')
    page.wait_for_timeout(1700)
    page.keyboard.up('Space')
    expect(host.locator('#status')).to_contain_text('Running',timeout=9000)
    page.screenshot(path=folder / 'live-running.png')
    host.locator('#stop').click()
    assert page.evaluate('!YanksonLab.row[3] && !YanksonLab.row[7]')
    host.locator('.head #reset').click()
    expect(host.locator('#status')).to_contain_text('Locked')
    assert not errors, errors


def test_followup04_duration_and_draft(page, demo_records, live_server, settings):
    from test_yankson_practical import contact, result

    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    open_signals(page, demo_records, live_server)
    host = page.locator('#yl-signals')
    loc = page.locator
    expect(host.locator('#more option')).to_have_text(['Oscilloscope','Fault diagnosis','Components'])
    assert host.locator('#more').evaluate('el=>el.selectedIndex') == -1
    host.locator('#advanced').dispatch_event('click')
    page.set_viewport_size({'width':390,'height':844})
    expect(host.locator('#runValue')).to_have_text('05:00')
    host.locator('#runSeconds').fill('1')
    host.locator('#runPlus').dispatch_event('click')
    expect(host.locator('#runValue')).to_have_text('00:02')
    host.locator('#runMinus').dispatch_event('click')
    assert page.evaluate('YanksonLab.duration') == 1
    loc('#yp-command').fill('Start')
    expect(loc('#yp-draft-help')).to_contain_text('Say “Start”')
    page.once('dialog', lambda dialog: dialog.accept())
    for phrase in ['stat','stats','starts','hey start','start']:
        loc('#yp-test-phrase').dispatch_event('click')
        result(page,phrase)
        assert loc('#yp-save').is_enabled() == (phrase=='start')
        assert page.evaluate('YanksonLab.row[3]') == 0
    loc('#yp-save').dispatch_event('click')
    expect(host.locator('#command')).to_contain_text('“Start”')
    host.locator('#close').dispatch_event('click')
    loc('#yp-practice').evaluate('el=>{if(!el.checked)el.click()}')
    contact(page,450)
    loc('#yp-listen').dispatch_event('click')
    page.clock.run_for(150)
    result(page,'Hey Start')
    assert page.evaluate('YanksonLab.row[3]') == 0
    page.evaluate('YanksonLab.pause()')
    expect(loc('#ys-reader-time')).to_contain_text('No current')
    loc('#yp-default').dispatch_event('click')
    expect(host.locator('#command')).to_contain_text('Hey Start')
    page.evaluate(RUN)
    page.clock.run_for(40)
    expect(host.locator('.strip #status')).to_contain_text('Run complete')
    loc('#replay').dispatch_event('click')
    loc('#seek').fill('388')
    expect(host.locator('.strip #status')).to_contain_text('Running')
    loc('#seek').fill('389')
    expect(host.locator('.strip #status')).to_contain_text('Run complete')
    assert page.evaluate('YanksonLab.duration') == 1
    assert not errors, errors


def open_signals(page, demo_records, live_server):
    from test_yankson_practical import MOCK, freeze_lab_clock

    page.add_init_script(MOCK)
    page.goto(live_server.url + '/accounts/login/')
    page.get_by_label('Email address or index number', exact=True).fill(demo_records['student'].email)
    page.get_by_label('Password', exact=True).fill('DemoPass!742')
    page.get_by_role('button', name='Sign in', exact=True).click()
    page.goto(live_server.url + URL)
    page.locator('#tour-close').click()
    page.locator('#yl-signals #powertrain').wait_for()
    page.locator('#ys-personalisation').evaluate('el=>el.open=true')
    freeze_lab_clock(page)


def test_stop_status_across_views_and_replay(page, demo_records, live_server, settings):
    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    open_signals(page, demo_records, live_server)
    host = page.locator('#yl-signals')
    strip = host.locator('.strip #status')
    complete = 'Run complete — Run relay open'
    emergency = 'Emergency stop activated'

    def check(message):
        page.clock.run_for(50)
        expect(strip).to_have_text(message)
        for selector in ['#ys-state', '#ys-status', '#yp-engine-state', '#yp-reason',
                         '#ys-monitor-state', '#ya-chain', '#ya-preflight',
                         '#ya-stand-status', '#ys-events', '#ys-readiness-strip']:
            expect(page.locator(selector)).to_contain_text(message)
        expect(host.locator('#feedback')).to_contain_text(message)
        assert page.evaluate('!YanksonLab.row[3] && !YanksonLab.row[7]')
        for view in VIEWS:
            if view in VIEWS[:5]:
                host.locator(f'#tabs [data-view="{view}"]').dispatch_event('click')
            else:
                host.locator('#more').select_option(view)
            expect(strip).to_have_text(message)
            if view == 'circuit':
                expect(host.locator('#compactNet')).to_contain_text(message)

    page.evaluate('YanksonLab.setDuration(1)')
    page.evaluate(RUN)
    check(complete)
    host.locator('#stop').dispatch_event('click')
    check(emergency)
    page.locator('#replay').dispatch_event('click')
    page.locator('#seek').fill('388')
    expect(strip).to_contain_text('Running')
    page.locator('#single').dispatch_event('click')
    expect(strip).to_have_text('Replay · ' + complete)
    page.locator('#seek').fill('611')
    expect(strip).to_have_text('Replay · ' + emergency)
    host.locator('.head #reset').dispatch_event('click')
    expect(strip).to_have_text('Locked')
    page.evaluate('YanksonLab.setDuration(300)')
    page.evaluate(RUN)
    page.clock.run_for(50)
    expect(strip).to_contain_text('Running')
    page.set_viewport_size({'width':390,'height':844})
    host.locator('#stop').dispatch_event('click')
    check(emergency)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    host.locator('.head #reset').dispatch_event('click')
    page.evaluate("document.querySelector('#ys-interlockOK').checked=false;YanksonLab.step()")
    page.clock.run_for(40)
    expect(strip).to_have_text('Fault')
    assert not errors, errors

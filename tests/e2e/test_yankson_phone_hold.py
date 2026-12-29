"""Phone touch input on the live workspace with an isolated demo student."""
import pytest
from playwright.sync_api import expect
from test_yankson_signals import open_signals

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]


def test_phone_pad(page, demo_records, live_server, settings):
    settings.YANKSON_LEARNING_MODE = 'live'
    settings.YANKSON_SIGNAL_LAB = True
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_viewport_size({'width': 390, 'height': 844})
    session = page.context.new_cdp_session(page)
    session.send('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
    open_signals(page, demo_records, live_server)
    pad = page.locator('#yp-hold')
    reset = page.locator('#yl-signals .head #reset')

    def touch(kind, offset=0):
        points = [] if kind in ('End', 'Cancel') else [
            {'x': x, 'y': y + offset, 'id': 1}
        ]
        session.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': points})

    def position():
        pad.scroll_into_view_if_needed()
        box = pad.bounding_box()
        return box['x'] + 30, box['y'] + box['height'] / 2

    x, y = position()
    page.locator('#yp-practice').evaluate('el=>{if(el.checked)el.click()}')
    touch('Start')
    page.clock.run_for(450)
    touch('End')
    assert not page.evaluate('YanksonLab.row[2] || YanksonLab.row[3]')
    page.locator('#yp-practice').evaluate('el=>el.click()')
    # A phone must not depend on explicit pointer capture for a touch hold.
    pad.evaluate('''el=>{el.setPointerCapture=()=>{throw new Error("capture unavailable")}}''')
    for duration, action, expected in [(80,'End','none'), (400,'Cancel','none'),
                                       (400,'End','voice'), (1800,'End','direct')]:
        reset.dispatch_event('click')
        x, y = position()
        touch('Start')
        page.clock.run_for(50)
        touch('Move', 14)
        page.clock.run_for(duration-50)
        touch(action)
        page.clock.run_for(100)
        assert page.evaluate('Boolean(YanksonLab.row[2])') == (expected == 'voice')
        assert page.evaluate('YanksonLab.snapshot().rows.filter(r=>r[13]).length') == int(expected == 'direct')
    expect(page.locator('#yp-start-source')).to_contain_text('long contact')
    assert not errors, errors

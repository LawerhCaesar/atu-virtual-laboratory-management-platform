"""Rendered voice lifecycle tests use simulated callbacks, never claimed as human trials."""
import json
from pathlib import Path
import pytest
from playwright.sync_api import expect
from test_yankson_ui_follow_up import basic_lab
from test_yankson_practical import contact,result
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]

@pytest.mark.parametrize('width',[1366,390])
def test_inline_reader_stationary_and_manual_retry(page,demo_records,live_server,width):
    basic_lab(page,demo_records,live_server,width)
    page.set_viewport_size({'width':width,'height':768 if width>1000 else 844})
    page.locator('#yp-practice').check()
    page.evaluate("SpeechRecognition.prototype.stop=function(){this.stops=(this.stops||0)+1}")
    page.locator('#yp-test-phrase').scroll_into_view_if_needed()
    y=page.evaluate('scrollY')
    page.locator('#yp-test-phrase').click()
    assert abs(page.evaluate('scrollY')-y)<2
    expect(page.locator('#ys-test-reader-title')).to_contain_text('Ready')
    page.evaluate("recognizers.at(-1).onspeechstart();recognizers.at(-1).onresult({results:[Object.assign([{transcript:'private provisional token'}],{isFinal:false})]})")
    expect(page.locator('#ys-test-reader-preview')).to_contain_text('private provisional token')
    page.evaluate('recognizers.at(-1).onend()')
    expect(page.locator('#ys-test-reader-preview')).to_have_text('')
    assert 'private provisional token' not in page.evaluate('JSON.stringify(YanksonPractical.metadata())')
    expect(page.locator('#yp-manual-option')).to_be_visible()
    contact(page,350)
    # Move from diagnostic reader back to the production reader without forcing scroll.
    page.locator('#yp-manual').check()
    page.locator('#yp-listen').scroll_into_view_if_needed();y=page.evaluate('scrollY')
    page.locator('#yp-listen').click()
    assert abs(page.evaluate('scrollY')-y)<2
    expect(page.locator('#ys-reader-title')).to_have_text('Ready · speak now')
    expect(page.locator('#yp-finish')).to_be_visible()
    page.locator('#yp-finish').click();assert page.evaluate('recognizers.at(-1).stops')==1
    result(page,'Start')
    assert not page.evaluate('YanksonLab.row[3]')
    page.evaluate('recognizers.at(-1).onend()')
    expect(page.locator('#ys-monitor-state')).to_contain_text('CRANKING')
    page.clock.run_for(4000)
    expect(page.locator('#ys-monitor-state')).to_contain_text('RUNNING')
    expect(page.locator('#ys-monitor-outputs')).to_have_text('Starter OFF · Run supply ON')
    page.locator('#ys-monitor-close').click();page.clock.run_for(200)
    expect(page.locator('#ys-start-monitor')).to_be_hidden()
    page.locator('#ys-input-toggle').click();expect(page.locator('#ys-inputs')).to_be_hidden()
    page.locator('#ys-input-toggle').click();expect(page.locator('#yp-listen')).to_be_visible()
    out=Path('test-results/voice-reader');out.mkdir(parents=True,exist_ok=True)
    page.screenshot(path=str(out/f'inline-{width}.png'),full_page=True)


def test_failure_remains_on_expiry_and_matching_words_do_not_bypass_can(page,demo_records,live_server):
    basic_lab(page,demo_records,live_server)
    page.locator('#yp-practice').check();contact(page,350);page.locator('#yp-listen').click()
    page.evaluate('recognizers.at(-1).onspeechstart();recognizers.at(-1).onend()')
    expect(page.locator('#yp-reason')).to_contain_text('no final transcript')
    page.clock.run_for(11000)
    expect(page.locator('#yp-reason')).to_contain_text('no final transcript')
    expect(page.locator('#yp-reason')).to_contain_text('expired')
    expect(page.locator('#ys-start-monitor')).to_be_hidden()
    page.locator('#ys-reset').click()
    page.locator('#ys-input-advanced').evaluate('e=>e.open=true')
    page.locator('#yp-wire-canh').evaluate("e=>{for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true}")
    page.locator('#yp-wire-canh').uncheck();page.clock.run_for(100)
    contact(page,350);page.locator('#yp-listen').click();result(page,'Start')
    expect(page.locator('#ys-reader-message')).to_contain_text('CAN')
    expect(page.locator('#ys-start-monitor')).to_be_hidden()
    assert not page.evaluate('YanksonLab.row[3]')

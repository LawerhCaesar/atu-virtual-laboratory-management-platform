"""Rendered acceptance checks for the public entry points and independent timers."""
import json
from pathlib import Path
import pytest
from playwright.sync_api import expect

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]
SIZES = [(1920,1080),(1440,900),(1366,768),(1024,768),(768,1024),(390,844)]


def facts(page):
    count = []
    def respond(route):
        count.append(route.request.url)
        route.fulfill(json={'id':f'fact-{len(count)}','title':f'Lesson {len(count)}','text':'An electric motor converts electrical energy into motion.','source_url':'https://afdc.energy.gov/vehicles/electric_basics.html','source_name':'U.S. Department of Energy','credit':'Source-checked backup fact','license_url':'','mode':'backup','illustration':'bev'})
    page.route('**/learning/fact/*',respond)
    return count


@pytest.mark.parametrize('width,height', SIZES)
def test_welcome_and_access_layout_keyboard_and_assets(page, live_server, width, height):
    facts(page)
    page.set_viewport_size({'width':width,'height':height})
    page.emulate_media(reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    out=Path('test-results/welcome-access');out.mkdir(parents=True,exist_ok=True)
    for route,name in [('/','home'),('/accounts/access/','access')]:
        page.goto(live_server.url+route)
        if route == '/':
            expect(page.locator('#learning-topic')).to_have_text('Lesson 1')
        page.wait_for_function("[...document.images].filter(i=>!i.closest('[hidden]')).every(i=>i.complete&&i.naturalWidth>0)")
        expect(page.locator('footer small')).to_contain_text('© 2026 Atrax-R Technologies. All rights reserved.')
        expect(page.locator('footer')).to_have_count(1)
        metrics=page.evaluate('''()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,footer:document.querySelector('footer').getBoundingClientRect().bottom+scrollY})''')
        assert metrics['width'] <= width
        assert abs(metrics['height']-metrics['footer']) < 2
        if width>=1000: assert metrics['height']<=height+1
        assert page.locator('.cohort-placeholder').count()==0
        assert page.evaluate("[...document.images].filter(i=>!i.closest('[hidden]')).every(i=>i.complete&&i.naturalWidth>0)")
        page.keyboard.press('Tab')
        assert page.evaluate("document.activeElement.tagName==='A'")
        page.add_script_tag(path='node_modules/axe-core/axe.min.js')
        result=page.evaluate("async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})")
        assert not result['violations'],json.dumps(result['violations'],indent=2)
        page.screenshot(path=str(out/f'{name}-{width}.png'),full_page=True)
    assert not errors
    expect(page.locator('.access-role-card')).to_have_count(3)
    page.locator('[data-workspace="administrator"]').click()
    expect(page.locator('input[name="workspace"]')).to_have_value('administrator')
    expect(page.get_by_role('link',name='Create an account',exact=False)).to_have_count(0)
    page.goto(live_server.url+'/accounts/access/')
    page.locator('[data-workspace="student"]').click()
    expect(page.locator('input[name="workspace"]')).to_have_value('student')
    page.get_by_role('link',name='Request a Student account').click()
    expect(page.locator('#id_role')).to_have_value('STUDENT')


def test_independent_carousel_and_discovery_timers_focus_and_motion(page, live_server):
    requests=facts(page);page.clock.install();page.goto(live_server.url)
    expect(page.locator('#learning-topic')).to_have_text('Lesson 1')
    expect(page.locator('[data-slide="ice"]')).to_be_visible()
    page.clock.run_for(6000)
    expect(page.locator('[data-slide="bev"]')).to_be_visible()
    assert len(requests)==1
    page.get_by_role('button',name='Next engineering slide').click()
    expect(page.locator('[data-slide="fcev"]')).to_be_visible()
    page.clock.run_for(12000) # Focus stays on the navigation button: auto advance pauses.
    expect(page.locator('[data-slide="fcev"]')).to_be_visible()
    page.locator('#learning-next').focus()
    page.mouse.move(0,0)
    page.clock.run_for(6000)
    expect(page.locator('[data-slide="hybrid"]')).to_be_visible()
    page.locator('#slides-pause').click()
    page.locator('#learning-next').focus();page.mouse.move(0,0)
    page.clock.run_for(36000)
    expect(page.locator('[data-slide="hybrid"]')).to_be_visible()
    expect(page.locator('#learning-topic')).to_have_text('Lesson 2')
    page.get_by_role('button',name='Previous engineering slide').click()
    expect(page.locator('[data-slide="fcev"]')).to_be_visible()
    page.emulate_media(reduced_motion='reduce')
    page.goto(live_server.url)
    expect(page.locator('#slides-pause')).to_have_text('Resume slides')
    page.clock.run_for(18000)
    expect(page.locator('[data-slide="ice"]')).to_be_visible()


def test_unavailable_illustration_and_long_fact_keep_controls_usable(page, live_server):
    page.route('**/images/welcome/ice.svg',lambda route:route.abort())
    facts(page);page.goto(live_server.url)
    expect(page.locator('[data-slide="ice"] .image-fallback')).to_be_visible()
    expect(page.locator('[data-slide="ice"] img')).not_to_be_visible()
    page.locator('#learning-text').evaluate("e=>e.textContent='A long educational explanation. '.repeat(38)")
    assert page.locator('.learning-copy').evaluate('e=>e.scrollHeight>e.clientHeight')
    expect(page.locator('#learning-next')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

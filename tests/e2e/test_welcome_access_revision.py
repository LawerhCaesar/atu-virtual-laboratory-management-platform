"""Rendered acceptance checks for the public entry points and synchronized scene."""
import json
from pathlib import Path
import pytest
from playwright.sync_api import expect

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]
SIZES = [(1920,1080),(1440,900),(1366,768),(1280,720),(1024,768),(768,1024),(390,844),(375,667)]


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
            expect(page.locator('#welcome-title')).to_contain_text('Engineering at Your Fingertips')
        page.wait_for_function("[...document.images].filter(i=>!i.closest('[hidden]')).every(i=>i.complete&&i.naturalWidth>0)")
        expect(page.locator('footer small')).to_contain_text('© 2026 Atrax-R Technologies. All rights reserved.')
        expect(page.locator('footer')).to_have_count(1)
        metrics=page.evaluate('''()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,footer:document.querySelector('footer').getBoundingClientRect().bottom+scrollY})''')
        assert metrics['width'] <= width
        assert abs(metrics['height']-metrics['footer']) < 2
        if route=='/': assert metrics['height']<=height+1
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


def test_topics_keep_image_fact_and_credits_together(page,live_server):
    page.goto(live_server.url);page.wait_for_function('window.WelcomeStories')
    for category in ['BEV','FCEV','HEV','VD','ICE']:
        page.locator(f'[data-topic="{category}"]').click();page.wait_for_function('(c)=>window.WelcomeStories.current.category===c&&!window.WelcomeStories.pending',arg=category)
        story=page.evaluate('window.WelcomeStories.current')
        expect(page.locator('#learning-text')).to_have_text(story['summary']);expect(page.locator('#photo-source')).to_have_attribute('href',story['imageSource']);expect(page.locator('#story-image')).to_have_attribute('alt',story['alt'])
        assert page.locator('#story-image').evaluate('e=>e.naturalWidth>0')
    assert page.evaluate("document.querySelectorAll('script[src*=welcome-slides]').length")==0


def test_unavailable_photo_retains_complete_scene_and_enlarged_text_can_scroll(page,live_server):
    page.goto(live_server.url);page.wait_for_function('window.WelcomeStories');before=page.evaluate('window.WelcomeStories.current')
    page.route('**/images/welcome/refined/*.webp',lambda route:route.abort())
    page.locator('[data-topic=VD]').click();expect(page.locator('#learning-note')).to_contain_text('Unable to load')
    assert page.evaluate('window.WelcomeStories.current')==before
    expect(page.locator('#learning-topic')).to_have_text(before['title']);expect(page.locator('#photo-source')).to_have_attribute('href',before['imageSource'])
    page.locator('html').evaluate("e=>e.style.fontSize='200%'");page.set_viewport_size({'width':390,'height':500});page.wait_for_timeout(100)
    assert page.evaluate('document.documentElement.scrollHeight>innerHeight')
    page.locator('footer').scroll_into_view_if_needed();expect(page.locator('footer')).to_be_visible()

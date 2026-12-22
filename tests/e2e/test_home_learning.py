"""The unified homepage replaces the earlier independent fact/carousel clocks."""
import json
from pathlib import Path
import pytest
from playwright.sync_api import expect
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]

@pytest.mark.parametrize('width',[1280,390])
def test_public_learning_rotates_every_minute_and_can_pause(page,live_server,width):
    page.set_viewport_size({'width':width,'height':900});page.emulate_media(reduced_motion='reduce');page.clock.install();page.goto(live_server.url)
    page.wait_for_function('window.WelcomeStories');before=page.locator('.unified-hero').get_attribute('data-story-id')
    assert page.evaluate('WelcomeStories.phase')=='overview'
    page.clock.run_for(5000);page.wait_for_function("WelcomeStories.phase==='fact'&&!WelcomeStories.pending");before=page.evaluate('WelcomeStories.current.id')
    page.clock.run_for(54000);assert page.locator('.unified-hero').get_attribute('data-story-id')==before
    page.clock.run_for(1000);page.wait_for_function('(id)=>window.WelcomeStories.current.id!==id',arg=before)
    first=page.locator('.unified-hero').get_attribute('data-story-id');current=page.evaluate('window.WelcomeStories.current')
    expect(page.locator('#learning-topic')).to_have_text(current['title']);expect(page.locator('#story-image')).to_have_attribute('alt',current['alt']);expect(page.locator('#photo-license')).to_have_attribute('href',current['imageLicenseUrl'])
    page.clock.run_for(60000);page.wait_for_function('(id)=>window.WelcomeStories.current.id!==id',arg=first)
    page.locator('#learning-pause').click();paused=page.evaluate('window.WelcomeStories.current.id');page.clock.run_for(120000);assert page.evaluate('window.WelcomeStories.current.id')==paused
    page.locator('#learning-next').click();page.wait_for_function('(id)=>window.WelcomeStories.current.id!==id',arg=paused)
    page.locator('#learning-pause').click();page.clock.run_for(60000);page.wait_for_function('!window.WelcomeStories.pending')
    assert page.locator('[data-carousel]').count()==0
    page.get_by_role('link',name='Sign in / Sign up',exact=False).click();page.locator('[data-workspace="student"]').click();expect(page.get_by_role('heading',name='Sign in',exact=True)).to_be_visible()

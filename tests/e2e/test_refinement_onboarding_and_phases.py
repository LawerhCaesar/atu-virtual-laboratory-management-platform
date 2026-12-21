import io
from pathlib import Path
import pytest
from django.core.management import call_command
from django.urls import reverse
from playwright.sync_api import expect
from apps.accounts.models import User
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]

def test_overview_pause_manual_and_rapid_switching(page,live_server):
    page.clock.install();page.goto(live_server.url);page.wait_for_function('window.WelcomeStories')
    assert page.evaluate('WelcomeStories.phase')=='overview'
    page.clock.run_for(2000);page.locator('#learning-pause').click()
    page.clock.run_for(20000);assert page.evaluate('WelcomeStories.phase')=='overview'
    page.locator('#learning-pause').click();page.clock.run_for(3000)
    page.wait_for_function("WelcomeStories.phase==='fact'&&!WelcomeStories.pending")
    before=page.evaluate('WelcomeStories.current.id');page.locator('#learning-next').click()
    page.wait_for_function('id=>WelcomeStories.current.id!==id&&!WelcomeStories.pending',arg=before)
    assert page.evaluate('WelcomeStories.phase')=='fact'
    for category in ['BEV','HEV','FCEV','VD']:page.locator(f'[data-topic={category}]').click()
    page.wait_for_function("WelcomeStories.current.category==='VD'&&!WelcomeStories.pending")
    page.clock.run_for(5000);page.wait_for_function("WelcomeStories.phase==='fact'&&!WelcomeStories.pending")
    assert page.evaluate('WelcomeStories.current.category')=='VD'
    page.locator('#learning-pause').click();before=page.evaluate('WelcomeStories.current.id')
    page.clock.run_for(120000);assert page.evaluate('WelcomeStories.current.id')==before
    page.locator('#learning-next').click();page.wait_for_function('id=>WelcomeStories.current.id!==id',arg=before)
    assert page.evaluate('WelcomeStories.paused')
    page.locator('#learning-pause').click();page.clock.run_for(60000)
    page.wait_for_function("WelcomeStories.current.category!=='VD'&&!WelcomeStories.pending")
    page.clock.run_for(5000);page.wait_for_function("WelcomeStories.phase==='fact'&&!WelcomeStories.pending")
    story=page.evaluate('WelcomeStories.current')
    expect(page.locator('#learning-text')).to_have_text(story['summary'])
    expect(page.locator('#story-image')).to_have_attribute('alt',story['alt'])
    expect(page.locator('#photo-source')).to_have_attribute('href',story['imageSource'])

def test_five_overviews_and_subjects_render_with_matching_credits(page,live_server):
    out=Path('test-results/refinements');out.mkdir(parents=True,exist_ok=True)
    page.clock.install();page.emulate_media(reduced_motion='reduce')
    for width,height in [(1366,768),(1920,1080),(390,844)]:
        page.set_viewport_size({'width':width,'height':height});page.goto(live_server.url);page.wait_for_function('window.WelcomeStories')
        for category in ['ICE','BEV','FCEV','HEV','VD']:
            if category!='ICE':page.locator(f'[data-topic={category}]').click()
            page.wait_for_function('(cat)=>WelcomeStories.current.category===cat&&!WelcomeStories.pending',arg=category)
            assert page.evaluate('WelcomeStories.phase')=='overview'
            page.wait_for_function("document.getElementById('story-image').complete&&document.getElementById('story-image').naturalWidth>0")
            page.screenshot(path=str(out/f'{category}-overview-{width}.png'))
            page.clock.run_for(5000);page.wait_for_function("WelcomeStories.phase==='fact'&&!WelcomeStories.pending")
            story=page.evaluate('WelcomeStories.current')
            expect(page.locator('#learning-topic')).to_have_text(story['title'])
            expect(page.locator('#photo-source')).to_have_attribute('href',story['imageSource'])
            page.screenshot(path=str(out/f'{category}-fact-{width}.png'))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1')

def test_admin_can_defer_and_resume_with_searchable_catalogue(page,live_server,demo_records):
    call_command('import_atu_catalogue',apply=True,stdout=io.StringIO())
    user=User.objects.create_user('onboarding-browser@example.edu',password='SyntheticPass!742',full_name='Synthetic Onboarding Student')
    page.goto(live_server.url+reverse('accounts:login'));page.locator('#id_username').fill('admin@atu-demo.local');page.locator('#id_password').fill('DemoPass!742');page.get_by_role('button',name='Sign in',exact=True).click()
    page.goto(live_server.url+reverse('accounts:pending_approvals'));page.locator('#pending-search').fill(user.email);page.get_by_role('button',name='Search',exact=True).click();page.get_by_role('button',name='Start setup',exact=True).click()
    page.locator('#id_faculty').select_option(label='Faculty of Engineering (FOE)')
    # Select by visible text rather than depending on seed-specific internal IDs/codes.
    department=page.locator('#id_department option').filter(has_text='Mechanical Engineering').first.get_attribute('value')
    page.locator('#id_department').select_option(department)
    page.locator('#programme-search').fill('Food and Bioprocess')
    expect(page.locator('#catalogue-status')).to_contain_text('1 matching programmes')
    page.locator('#id_student_or_staff_id').fill('SYNTHETIC-ONBOARDING')
    programme=page.locator('#id_programme option').filter(has_text='Food and Bioprocess').first.get_attribute('value')
    page.locator('#id_programme').select_option(programme)
    page.locator('#programme-search').press('Enter');user.refresh_from_db();assert user.approval_status=='ACADEMIC_SETUP'
    page.locator('[name=programme_needs_review]').check();page.get_by_role('button',name='Save draft / defer',exact=True).click()
    expect(page.get_by_role('button',name='Resume setup',exact=True)).to_be_visible()
    page.get_by_role('button',name='Resume setup',exact=True).click();expect(page.locator('#id_student_or_staff_id')).to_have_value('SYNTHETIC-ONBOARDING')
    out=Path('test-results/refinements');out.mkdir(parents=True,exist_ok=True);page.screenshot(path=str(out/'synthetic-admin-onboarding.png'),full_page=True)
    user.refresh_from_db();assert user.approval_status=='ACADEMIC_SETUP'

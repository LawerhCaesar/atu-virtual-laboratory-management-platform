from pathlib import Path
import pytest
from playwright.sync_api import expect
pytestmark=[pytest.mark.e2e,pytest.mark.django_db(transaction=True)]
@pytest.mark.parametrize('path,name',[
 ('/virtual-lab/bev/battery-energy-management/','Benard Kwao Esegbe'),
 ('/virtual-lab/fuel-delivery-optimisation/','Aziz Allotey'),
 ('/virtual-lab/vehicle-dynamics/steering-response/','David Adadzi'),
 ('/virtual-lab/hev/series-parallel-hybrid/','Adjei Desmond Usinkobo Kwasi'),
 ('/virtual-lab/bev/electric-motor-drive/','Edward Selorm Akortsu'),
 ('/virtual-lab/ice/coolant-temperature/','David Kweku Amachie'),
 ('/virtual-lab/brakelab/','Ebenezer Wilson'),
 ('/virtual-lab/ice/authenticated-engine-starting/','Emmanuel Yankson Sackey'),
 ('/virtual-lab/hev/p2-full-parallel-hybrid/','Lawrence Andoh'),
])
@pytest.mark.parametrize('width',[1440,390])
def test_student_profile_layout(page,demo_records,live_server,width,path,name):
 page.set_viewport_size({'width':width,'height':1000})
 page.goto(live_server.url+'/accounts/login/');page.get_by_label('Email address or index number',exact=True).fill(demo_records['student'].email);page.get_by_label('Password',exact=True).fill('DemoPass!742');page.get_by_role('button',name='Sign in',exact=True).click()
 page.goto(live_server.url+path)
 page.locator('#tour-close').click()
 card=page.locator('.module-student');expect(card).to_contain_text(name);card.scroll_into_view_if_needed()
 portrait=card.get_by_alt_text('Portrait of '+name,exact=True)
 expect(portrait).to_be_visible()
 portrait.evaluate('image => image.decode()')
 assert portrait.evaluate('image => image.naturalWidth > 0')
 expect(portrait).to_have_css('background-color','rgb(255, 255, 255)')
 if name.startswith('Emmanuel'):
  expect(card.get_by_role('heading',name='About the student')).to_have_count(0)
 if name == 'David Adadzi':expect(card).to_contain_text('Agate Mabot Co. Ltd.')
 if name == 'David Kweku Amachie':expect(card).to_contain_text('Scientific Officer')
 if name == 'Edward Selorm Akortsu':expect(card).to_contain_text('over 10 years')
 if name.startswith('Lawrence'):expect(card).to_contain_text('torque-split dynamics')
 Path('test-results/module-students').mkdir(parents=True,exist_ok=True)
 page.screenshot(path=f'test-results/module-students/profile-{name.replace(" ", "-")}-{width}.png')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.add_script_tag(path='node_modules/axe-core/axe.min.js')
 issues=page.evaluate("async()=> (await axe.run(document.querySelector('.module-student'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations")
 assert not issues,issues

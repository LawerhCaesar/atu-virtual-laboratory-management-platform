import pytest
from django.contrib.staticfiles import finders
from django.urls import reverse
from apps.accounts.models import User
from apps.core.laboratory import SYSTEM_MODELS
from apps.core.module_students import MODULE_STUDENTS

@pytest.mark.django_db
def test_student_profiles_on_every_module(client):
 u=User.objects.create_user(email='profile-test@example.test',password='DemoPass!742',full_name='QA',role='STUDENT',approval_status='ACTIVE')
 client.force_login(u)
 routes={m['route_name'] for models in SYSTEM_MODELS.values() for m in models}
 assert routes==set(MODULE_STUDENTS)
 for route in routes:
  r=client.get(reverse(route))
  assert r.status_code==200
  assert b'The student behind this module' in r.content
  if route == 'core:engine_generator':
   assert b'Portrait coming soon' not in r.content
   assert b'About the student' not in r.content
   assert b'module-student-portrait' not in r.content
   assert b'Gyebi Offei Henry' in r.content
   assert b'0125037M' in r.content
   assert b'Student name to be confirmed' not in r.content
  else:
   if route == 'core:yankson':
    assert b'About the student' not in r.content
   portraits = {
    'core:battery_energy': ('Benard Kwao Esegbe', 'benard-kwao-esegbe.png'),
    'core:fuel_delivery': ('Aziz Allotey', 'aziz-allotey.png'),
    'core:ect': ('David Kweku Amachie', 'david-kweku-amachie.png'),
    'core:yankson': ('Emmanuel Yankson Sackey', 'emmanuel-yankson-sackey.png'),
    'core:brakelab': ('Ebenezer Wilson', 'ebenezer-wilson.png'),
    'core:series_parallel': ('Adjei Desmond Usinkobo Kwasi', 'desmond-kwasi.png'),
    'core:edward': ('Edward Selorm Akortsu', 'edward-selorm.png'),
    'core:steering_response': ('David Adadzi', 'david-adadzi.png'),
    'core:p2_hybrid': ('Lawrence Andoh', 'lawrence-andoh.jpg'),
   }
   if route in portraits:
    name, filename = portraits[route]
    assert finders.find('images/students/' + filename)
    assert filename.encode() in r.content
    assert f'Portrait of {name}'.encode() in r.content
    assert b'Portrait coming soon' not in r.content
   else:
    assert b'Portrait coming soon' in r.content
   if route == 'core:battery_energy':
    assert b'Benard Kwao Esegbe' in r.content
    assert b'Full name to be confirmed' not in r.content
   if route == 'core:p2_hybrid':
    assert b'torque-split dynamics' in r.content
   elif route == 'core:edward':
    assert b'>Mechanical Engineer<' in r.content
    assert b'BTech and MTech in Mechanical Engineering' in r.content
    assert b'over 10 years' in r.content
    assert b'energy, manufacturing, mining and automotive sectors' in r.content
    assert b'A short student biography' not in r.content
   elif route == 'core:brakelab':
    assert b'Ebenezer Wilson' in r.content
    assert b'Hajime Shokai' in r.content
   elif route == 'core:wheel_slip':
    assert b'Abubakar Sadiq Ibrahim' in r.content
    assert b'Ghana Standards Authority' in r.content
    assert b'Meridian Port Services' in r.content
   elif route == 'core:fuel_delivery':
    assert b'Aziz Allotey' in r.content
    assert b'Japan Motor Trade Co. Limited' in r.content
    assert b'Cedar Engineering Co. Limited' in r.content
   elif route == 'core:ect':
    assert b'David Kweku Amachie' in r.content
    assert b'Scientific Officer' in r.content
    assert b'Sked Centre One Complex' in r.content
   elif route == 'core:series_parallel':
    assert b'Adjei Desmond Usinkobo Kwasi' in r.content
    assert b'Ghana Immigration Service' in r.content
    assert b'Full name to be confirmed' not in r.content
   elif route == 'core:steering_response':
    assert b'David Adadzi' in r.content
    assert b'Agate Mabot Co. Ltd.' in r.content
    assert b'A short student biography' not in r.content
   elif route != 'core:yankson':
    assert b'A short student biography' in r.content
 assert b'The student behind this module' not in client.get(reverse('core:laboratory')).content

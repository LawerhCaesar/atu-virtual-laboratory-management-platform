import pytest
from django.urls import reverse
from apps.accounts.forms import RegistrationForm
from apps.accounts.models import User
from apps.accounts.services import approve_for_academic_setup
from apps.academics.catalogue import registration_catalogue
from apps.academics.forms import AcademicSetupForm
from apps.academics.models import AcademicProfile, Department, Faculty, Programme
from .test_registration_index import payload

pytestmark = [pytest.mark.django_db,pytest.mark.usefixtures("catalogue")]


def test_verified_selection_persists_without_granting_or_creating_academic_access(client):
    response = client.post(reverse('accounts:register'), payload(programme='mtech-food-and-bioprocess-engineering'))
    assert response.status_code == 200
    user = User.objects.get(email='index@example.edu')
    assert user.registration_academics['department'] == 'Mechanical Engineering'
    assert user.registration_academics['programme'] == 'MTech Food and Bioprocess Engineering'
    assert user.registration_academics['catalogue_reviewed_on'] == '2026-11-21'
    assert user.approval_status == 'PENDING'
    assert not AcademicProfile.objects.filter(user=user).exists()
    assert Faculty.objects.count()==6
    administrator = User.objects.create_superuser('reviewer@example.edu', password='ReviewerPass!732', full_name='Reviewer')
    approve_for_academic_setup(user=user, reviewer=administrator)
    form = AcademicSetupForm(user=user)
    assert form.initial['department'] == Department.objects.get(name='Mechanical Engineering').pk
    assert form.initial['programme'] == Programme.objects.get(name='MTech Food and Bioprocess Engineering').pk
    user.refresh_from_db()
    assert user.approval_status == 'ACADEMIC_SETUP'
    assert not AcademicProfile.objects.filter(user=user).exists()
    html = client.get(reverse('accounts:register')).content.decode()
    assert 'registration-academic-catalogue' in html


@pytest.mark.parametrize('changes,field', [
    ({'faculty': ''}, 'faculty'), ({'department': ''}, 'department'),
    ({'programme': ''}, 'programme'), ({'department': 'computing'}, 'department'),
    ({'programme': 'hnd-automobile-engineering'}, 'programme'),
    ({'programme': 'btech-not-an-atu-programme'}, 'programme'),
    ({'programme': 'mtech-sustainable-electrical-power-engineering'}, 'programme'),
    ({'department': 'not-a-department'}, 'department'),
])
def test_server_rejects_missing_or_tampered_academic_combinations(changes, field):
    form = RegistrationForm(payload(**changes))
    assert not form.is_valid()
    assert field in form.errors


def test_unconfirmed_department_is_disclosed_and_not_promoted_to_an_assignment():
    form = RegistrationForm(payload(qualification='BTECH', index_number='01181429B', programme='btech-chemical-and-process-engineering'))
    assert not form.is_valid()
    assert 'programme' in form.errors
    assert not User.objects.exists()


def test_lecturer_requires_programme():
    form = RegistrationForm(payload(role='LECTURER', qualification='', index_number='', programme='', staff_id='STAFF'))
    assert not form.is_valid()
    assert 'programme' in form.errors


def test_catalogue_relationships_and_provenance_are_internally_consistent():
    data = registration_catalogue()
    faculties = {f['id'] for f in data['faculties']}
    departments = {d['id']: d for d in data['departments']}
    assert len(departments) == len(data['departments'])
    assert len({p['id'] for p in data['programmes']}) == len(data['programmes'])
    for department in departments.values():
        assert department['faculty'] in faculties
    for programme in data['programmes']:
        assert programme['qualification'] in {'HND', 'BTECH', 'MTECH'}
        assert all(source in data['sources'] for source in programme['sources'])
        if programme['department']:
            assert departments[programme['department']]['faculty'] == programme['faculty']
        else:
            assert programme['department_confirmed'] is False
    assert all(url.startswith('https://atu.edu.gh/') for url in data['sources'].values())


def test_every_active_relationship_supports_both_roles():
    from apps.academics.catalogue import available_catalogue
    rows = available_catalogue()['programmes']
    assert len(rows) == Programme.objects.filter(available_for_registration=True).count() > 70
    for row in rows:
        for role in ['STUDENT','LECTURER']:
            suffix = {'MTECH':'M','BTECH':'B','HND':'D'}.get(row['qualification'],'X')
            data = payload(role=role, faculty=row['faculty'], department=row['department'],
                           programme=row['id'], qualification=row['qualification'], staff_id='QA444',
                           index_number='00885522'+suffix if role=='STUDENT' else '')
            form = RegistrationForm(data)
            assert form.is_valid(), (row, form.errors)


def test_unavailable_retry_never_creates_identity(client):
    url = reverse('accounts:register')
    Programme.objects.update(available_for_registration=False)
    response = client.post(url,payload())
    assert b'Retry catalogue' in response.content and not User.objects.exists()
    Programme.objects.update(available_for_registration=True)
    retry = client.post(url,payload(retry='1'))
    assert b'index@example.edu' in retry.content and b'SafeExample' not in retry.content
    assert not User.objects.exists()


@pytest.mark.parametrize('role',['STUDENT','LECTURER'])
def test_atomic_approval_and_verified_correction(client, role):
    from apps.auditlog.models import AuditEvent
    data = payload(role=role,staff_id='STAFF-999')
    client.post(reverse('accounts:register'),data)
    user=User.objects.get(email=data['email'])
    original=user.registration_academics.copy()
    admin=User.objects.create_superuser('reviewer@example.edu',password='ReviewerPass!732',full_name='Reviewer')
    client.force_login(admin)
    approval=reverse('accounts:approve_account',args=[user.pk])
    programme=Programme.objects.get(catalogue_id=data['programme'])
    programme.available_for_registration=False
    programme.save()
    client.post(approval,{'action':'approve'})
    user.refresh_from_db()
    assert user.approval_status=='PENDING' and not AcademicProfile.objects.exists()
    programme.available_for_registration=True
    programme.save()
    client.post(approval,{'action':'approve'})
    user.refresh_from_db()
    assert user.is_platform_active and user.academic_profile.programme == programme
    url=reverse('academics:setup',args=[user.pk])
    new=Programme.objects.get(catalogue_id='mtech-automotive-engineering')
    change={'faculty':new.school_id,'department':'','programme':new.pk}
    assert client.post(url,change).status_code==200
    user.refresh_from_db()
    assert user.academic_profile.programme==programme
    assert client.post(url,dict(change,reason='Verified synthetic request')).status_code==302
    user.refresh_from_db()
    assert user.registration_academics==original and user.academic_profile.programme==new
    assert AuditEvent.objects.filter(action='ACADEMIC_AFFILIATION_CORRECTED',target_id=str(user.pk)).exists()

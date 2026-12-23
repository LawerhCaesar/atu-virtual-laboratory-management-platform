from io import StringIO
from unittest.mock import patch
import json
import pytest
from django.core.management import call_command
from django.urls import reverse
from apps.accounts.models import User
from apps.accounts.services import approve_for_academic_setup
from apps.academics.models import AcademicProfile, Faculty, Department, Programme
from apps.auditlog.models import AuditEvent
from .test_workflow import administrator, academic_structure, registration_payload
pytestmark=pytest.mark.django_db

def applicant():
    return User.objects.create_user('resume@example.edu',password='SafePassword!238',full_name='Resume Applicant')

def test_interrupted_and_invalid_setup_stays_searchable(client,administrator,academic_structure):
    user=applicant();client.force_login(administrator)
    client.post(reverse('accounts:approve_account',args=[user.pk]))
    url=reverse('academics:setup',args=[user.pk])
    assert client.get(url).status_code==200
    faculty,department,_=academic_structure
    invalid=client.post(url,{'faculty':faculty.pk,'department':department.pk,'programme':'','student_or_staff_id':'CASE-1'})
    assert invalid.status_code==200
    queue=client.get(reverse('accounts:pending_approvals'),{'q':'RESUME@example.edu'})
    assert user.email in queue.content.decode()
    user.refresh_from_db();assert user.approval_status=='ACADEMIC_SETUP'
    assert not AcademicProfile.objects.filter(user=user).exists()
    assert client.get(reverse('core:dashboard')).context['pending_count']==1

def test_draft_survives_new_session_without_access(client,administrator):
    user=applicant();client.force_login(administrator)
    approve_for_academic_setup(user=user,reviewer=administrator)
    url=reverse('academics:setup',args=[user.pk])
    client.post(url,{'action':'draft','student_or_staff_id':'CASE-2','programme_needs_review':'on'})
    client.logout();client.force_login(administrator)
    response=client.get(url)
    assert response.context['form'].initial['student_or_staff_id']=='CASE-2'
    assert 'Programme needs review' in client.get(reverse('accounts:pending_approvals')).content.decode()
    client.logout();client.post(reverse('accounts:login'),{'username':user.email,'password':'SafePassword!238'})
    assert '_auth_user_id' not in client.session

def test_failure_rolls_back_profile_and_activation(client,administrator,academic_structure):
    user=applicant();client.force_login(administrator);approve_for_academic_setup(user=user,reviewer=administrator)
    faculty,department,programme=academic_structure
    with patch('apps.academics.services.record_event',side_effect=ValueError('Synthetic interruption')):
        response=client.post(reverse('academics:setup',args=[user.pk]),{'faculty':faculty.pk,'department':department.pk,'programme':programme.pk,'student_or_staff_id':'CASE-3'})
    assert response.status_code==200
    user.refresh_from_db();assert user.approval_status=='ACADEMIC_SETUP'
    assert not AcademicProfile.objects.filter(user=user).exists()

def test_repeated_start_is_idempotent_and_terminal_states_preserved(administrator):
    user=applicant()
    approve_for_academic_setup(user=user,reviewer=administrator)
    approve_for_academic_setup(user=user,reviewer=administrator)
    assert AuditEvent.objects.filter(action='ACADEMIC_SETUP_STARTED',target_id=str(user.pk)).count()==1
    assert not AuditEvent.objects.filter(action='ACCOUNT_APPROVED',target_id=str(user.pk)).exists()
    user.approval_status='REJECTED';user.save()
    with pytest.raises(ValueError):approve_for_academic_setup(user=user,reviewer=administrator)
    user.refresh_from_db();assert user.approval_status=='REJECTED'

def test_reconciliation_is_masked_readonly_and_repeatable(administrator):
    user=applicant();approve_for_academic_setup(user=user,reviewer=administrator)
    outputs=[]
    for _ in range(2):
        out=StringIO();call_command('reconcile_onboarding',stdout=out);outputs.append(out.getvalue())
    assert outputs[0]==outputs[1]
    assert user.email not in outputs[0]
    assert json.loads(outputs[0])['mutations']==0

def test_import_twice_preserves_existing_affiliations():
    for _ in range(2):call_command('import_atu_catalogue',apply=True,stdout=StringIO())
    counts=(Faculty.objects.count(),Department.objects.count(),Programme.objects.count())
    call_command('import_atu_catalogue',apply=True,stdout=StringIO())
    assert counts==(Faculty.objects.count(),Department.objects.count(),Programme.objects.count())
    assert counts[0]==6 and counts[2]>50

def test_duplicate_registration_returns_same_neutral_receipt(client,catalogue):
    first=client.post(reverse('accounts:register'),registration_payload())
    second=client.post(reverse('accounts:register'),registration_payload())
    assert first.templates[0].name == second.templates[0].name, getattr(second.context.get("form"), "errors", None)
    assert User.objects.filter(email='ama@example.edu').count()==1

@pytest.mark.django_db(transaction=True)
def test_concurrent_final_approvals_create_one_profile_and_audit(administrator,academic_structure):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    from django.db import connection, close_old_connections, connections
    from apps.academics.forms import AcademicSetupForm
    from apps.academics.services import complete_academic_setup
    if connection.vendor != 'postgresql':
        pytest.skip('Row-lock concurrency requires PostgreSQL; runs in PostgreSQL CI.')
    user=applicant();approve_for_academic_setup(user=user,reviewer=administrator)
    faculty,department,programme=academic_structure
    barrier=Barrier(2)
    def finish():
        close_old_connections()
        try:
            account=User.objects.get(pk=user.pk)
            reviewer=User.objects.get(pk=administrator.pk)
            form=AcademicSetupForm({'faculty':faculty.pk,'department':department.pk,'programme':programme.pk,'student_or_staff_id':'CONCURRENT-1'},user=account)
            assert form.is_valid(),form.errors
            barrier.wait(timeout=10)
            try:
                complete_academic_setup(user=account,configured_by=reviewer,profile_form=form)
                return 'completed'
            except ValueError:
                return 'already-completed'
        finally:
            connections.close_all()
    with ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(lambda _:finish(),range(2)))
    assert sorted(results)==['already-completed','completed']
    assert AcademicProfile.objects.filter(user=user).count()==1
    assert AuditEvent.objects.filter(action='ACADEMIC_SETUP_COMPLETED',target_id=str(user.pk)).count()==1

def test_catalogue_dry_run_and_apply_preserve_original_profile(academic_structure):
    faculty,department,programme=academic_structure
    user=applicant();user.approval_status='ACTIVE';user.save()
    profile=AcademicProfile.objects.create(user=user,faculty=faculty,department=department,programme=programme,student_or_staff_id='ORIGINAL-AFFILIATION')
    before=(Faculty.objects.count(),Department.objects.count(),Programme.objects.count())
    call_command('import_atu_catalogue',stdout=StringIO())
    assert before==(Faculty.objects.count(),Department.objects.count(),Programme.objects.count())
    call_command('import_atu_catalogue',apply=True,stdout=StringIO())
    profile.refresh_from_db();faculty.refresh_from_db();user.refresh_from_db()
    assert (profile.faculty_id,profile.department_id,profile.programme_id)==(faculty.pk,department.pk,programme.pk)
    assert faculty.code=='ENG' and user.approval_status=='ACTIVE'

def test_invalid_setup_relationship_stays_pending(client,administrator,academic_structure):
    user=applicant();approve_for_academic_setup(user=user,reviewer=administrator)
    faculty,department,programme=academic_structure
    other=Faculty.objects.create(name='Synthetic Other Faculty',code='OTHER')
    client.force_login(administrator)
    response=client.post(reverse('academics:setup',args=[user.pk]),{'faculty':other.pk,'department':department.pk,'programme':programme.pk,'student_or_staff_id':'INVALID-PAIR'})
    assert response.status_code==200 and 'department' in response.context['form'].errors
    assert not AcademicProfile.objects.filter(user=user).exists()
    assert User.objects.incomplete_registrations().filter(pk=user.pk).exists()

def test_explicit_rejection_remains_terminal(client,administrator):
    user=applicant();approve_for_academic_setup(user=user,reviewer=administrator)
    client.force_login(administrator)
    url=reverse('accounts:reject_account',args=[user.pk])
    client.post(url);client.post(url)
    user.refresh_from_db();assert user.approval_status=='REJECTED'
    assert user.check_password('SafePassword!238')
    assert not User.objects.incomplete_registrations().filter(pk=user.pk).exists()
    assert AuditEvent.objects.filter(action='ACCOUNT_REJECTED',target_id=str(user.pk)).count()==1

def test_additive_fields_have_database_defaults_for_older_code(academic_structure):
    from django.db import connection
    user=applicant()
    # Simulate the previous release inserting only the columns it knows.
    fields=[field.column for field in User._meta.fields if field.column not in ['id','onboarding_draft']]
    quote=connection.ops.quote_name
    columns=','.join(quote(field) for field in fields)
    values=','.join('%s' if field=='email' else quote(field) for field in fields)
    with connection.cursor() as cursor:
        cursor.execute(f'INSERT INTO {quote(User._meta.db_table)} ({columns}) SELECT {values} FROM {quote(User._meta.db_table)} WHERE id=%s',['legacy-default@example.edu',user.pk])
        cursor.execute('INSERT INTO academics_programme (department_id,name,code) VALUES (%s,%s,%s)',[academic_structure[1].pk,'Legacy inserted programme','LEGACY-PROGRAMME'])
    assert User.objects.get(email='legacy-default@example.edu').onboarding_draft=={}
    programme=Programme.objects.get(code='LEGACY-PROGRAMME')
    assert programme.award=='' and programme.source_url=='' and programme.source_checked_on is None

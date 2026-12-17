"""Public entry points remain navigation hints, never authorization grants."""
import pytest
from django.core.cache import cache
from django.test import Client
from django.urls import reverse
from apps.accounts.models import User
from apps.core.models import SupportRequest, Notification

pytestmark = pytest.mark.django_db


def test_three_role_entry_points_and_safe_next(client):
    response = client.get('/accounts/access/?next=/virtual-lab/')
    assert response.status_code == 200
    assert response.content.count(b'class="access-role-card"') == 3
    for role in ('administrator', 'lecturer', 'student'):
        assert f'role={role}'.encode() in response.content
    assert b'next=%2Fvirtual-lab%2F' in response.content
    assert b'evil.example' not in client.get('/accounts/access/?next=https://evil.example/').content
    assert client.get('/accounts/register/?role=administrator').url == '/accounts/access/'
    for role, value in [('student', User.Role.STUDENT), ('lecturer', User.Role.LECTURER)]:
        assert client.get(f'/accounts/register/?role={role}').context['form'].initial['role'] == value
    assert b'href="/accounts/register/' not in client.get('/accounts/login/?role=administrator').content


def test_role_hint_cannot_escalate_or_override_next(client):
    user = User.objects.create_user(email='entry@example.test', password='SyntheticPass!742', role=User.Role.STUDENT, approval_status='ACTIVE')
    response = client.post('/accounts/login/?next=/admin/', {'username': user.email, 'password': 'SyntheticPass!742', 'workspace': 'administrator'})
    assert response.status_code == 302 and response.url == '/dashboard/'
    user.refresh_from_db()
    assert user.role == User.Role.STUDENT and not user.is_superuser
    assert client.get('/accounts/login/?role=lecturer').url == '/dashboard/'
    client.logout()
    assert client.post('/accounts/login/?next=/virtual-lab/', {'username': user.email, 'password': 'SyntheticPass!742', 'workspace': 'student'}).url == '/virtual-lab/'


def test_pending_account_remains_blocked(client):
    user = User.objects.create_user(email='waiting@example.test', password='SyntheticPass!742', role=User.Role.STUDENT)
    response = client.post('/accounts/login/?role=administrator', {'username': user.email, 'password': 'SyntheticPass!742', 'workspace': 'administrator'})
    assert response.status_code == 200 and '_auth_user_id' not in client.session


def test_guest_support_validation_privacy_and_throttle(client):
    cache.clear()
    data = {'contact_email': 'guest@example.test', 'subject': 'Cannot access my account', 'message': 'My account is awaiting approval.'}
    assert client.post('/help/', {**data, 'contact_email': 'invalid'}).status_code == 200
    assert not SupportRequest.objects.exists()
    assert client.post('/help/', {**data, 'website': 'bot'}).status_code == 302
    assert not SupportRequest.objects.exists()
    for _ in range(3):
        assert client.post('/help/', data).status_code == 302
    ticket = SupportRequest.objects.first()
    assert ticket.submitted_by is None and ticket.contact_email == data['contact_email']
    assert b'Cannot access my account' not in client.get('/help/').content
    limited = client.post('/help/', data)
    assert limited.status_code == 200 and b'Too many requests' in limited.content
    assert SupportRequest.objects.count() == 3
    admin = User.objects.create_user(email='support-admin@example.test', password='SyntheticPass!742', role='ADMIN', approval_status='ACTIVE')
    client.force_login(admin)
    assert data['contact_email'].encode() in client.get(reverse('core:support_management')).content
    # Reuse the project's actual named route; a guest response must not notify a null recipient.
    assert client.post(reverse('core:support_review', args=[ticket.pk]), {'status': 'RESOLVED', 'response': 'Contact the department.'}).status_code == 302
    assert not Notification.objects.exists()
    cache.clear()


def test_guest_support_keeps_csrf_protection():
    client = Client(enforce_csrf_checks=True)
    assert client.post('/help/', {'contact_email': 'guest@example.test', 'subject': 'Question', 'message': 'Please help.'}).status_code == 403

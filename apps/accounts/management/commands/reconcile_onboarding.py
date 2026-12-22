"""Read-only recovery inventory: visibility is repaired by the queue query, not account resets."""
import json
from django.core.management.base import BaseCommand
from django.utils.crypto import salted_hmac
from apps.accounts.models import User
from apps.academics.models import AcademicProfile

class Command(BaseCommand):
    help = 'Read-only onboarding reconciliation. No passwords, email addresses or user records are written.'
    def add_arguments(self, parser):
        parser.add_argument('--email', help='Exact email filter; prefer admin queue search to avoid shell history.')
    def handle(self, *args, **options):
        users=User.objects.exclude(role=User.Role.ADMINISTRATOR)
        if options['email']:
            users=users.filter(email__iexact=options['email'].strip())
        rows=[]
        for user in users.order_by('pk'):
            profile=AcademicProfile.objects.filter(user=user).first()
            incomplete=not profile or not profile.department_id or (user.role==User.Role.STUDENT and not profile.programme_id)
            visible=user.approval_status in [User.ApprovalStatus.PENDING,User.ApprovalStatus.ACADEMIC_SETUP]
            if not visible and not (incomplete and user.approval_status==User.ApprovalStatus.ACTIVE):
                continue
            rows.append({'record':salted_hmac('onboarding-report',str(user.pk)).hexdigest()[:12],
                'status':user.approval_status,'profileIncomplete':incomplete,'pendingQueueVisible':visible,
                'action':'Resume existing registration; preserve identity and approval requirement.' if visible else 'Manual review required; active account left unchanged.'})
        self.stdout.write(json.dumps({'readOnly':True,'records':rows,'mutations':0},sort_keys=True))

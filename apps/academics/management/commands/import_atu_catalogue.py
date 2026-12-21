import hashlib
import json
from django.core.management.base import BaseCommand
from django.db import transaction
from apps.academics.catalogue import registration_catalogue, validate_catalogue
from apps.academics.models import Faculty, Department, Programme

class Command(BaseCommand):
    help = 'Non-destructive ATU catalogue import. Dry run by default; internal codes are not official ATU codes.'
    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true')
    @transaction.atomic
    def handle(self, *args, **options):
        data = registration_catalogue()
        validate_catalogue(data)
        counts = {'faculties_created': 0, 'departments_created': 0, 'programmes_created': 0, 'unconfirmed': []}
        faculties = {}
        departments = {}
        def code(key):
            return 'ATU-' + hashlib.sha256(key.encode()).hexdigest()[:16].upper()
        for item in data['faculties']:
            obj, created = Faculty.objects.get_or_create(name=item['name'], defaults={'code':code('faculty:'+item['id'])})
            faculties[item['id']] = obj
            counts['faculties_created'] += created
        for item in data['departments']:
            obj, created = Department.objects.get_or_create(faculty=faculties[item['faculty']],name=item['name'],defaults={'code':code('department:'+item['id'])})
            departments[item['id']] = obj
            counts['departments_created'] += created
        for item in [*data['programmes'], *data.get('additional_programmes', [])]:
            if not item['department_confirmed'] or not item['department']:
                counts['unconfirmed'].append(item['id'])
                continue
            _,created = Programme.objects.get_or_create(department=departments[item['department']],name=item['name'],defaults={'code':code(item['id']), 'award':item['qualification'], 'source_url':data['sources'][item['sources'][0]], 'source_checked_on':item.get('checked_on',data['reviewed_on'])})
            counts['programmes_created'] += created
        counts['applied'] = options['apply']
        if not options['apply']:
            transaction.set_rollback(True)
        self.stdout.write(json.dumps(counts,sort_keys=True))

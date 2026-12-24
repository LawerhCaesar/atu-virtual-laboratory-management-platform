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
        active = []
        for item in [*data['programmes'], *data.get('additional_programmes', [])]:
            if not item.get('school_direct') and not item['department_confirmed']:
                counts['unconfirmed'].append(item['id'])
                continue
            department = departments.get(item['department'])
            school = None if department else faculties[item['faculty']]
            programme, created = Programme.objects.get_or_create(
                department=department, school=school, name=item['name'],
                defaults={'code': code(item['id'])},
            )
            if programme.catalogue_id not in (None, item['id']):
                raise ValueError('Programme identifier conflict')
            programme.catalogue_id = item['id']
            programme.award = item['qualification']
            programme.source_url = data['sources'][item['sources'][0]]
            programme.source_checked_on = item.get('checked_on', data['reviewed_on'])
            programme.available_for_registration = True
            programme.save(update_fields=['catalogue_id','award','source_url','source_checked_on','available_for_registration'])
            active.append(programme.pk)
            counts['programmes_created'] += created
        Programme.objects.filter(catalogue_id__isnull=False).exclude(pk__in=active).update(available_for_registration=False)
        counts['active'] = len(active)
        counts['applied'] = options['apply']
        if not options['apply']:
            transaction.set_rollback(True)
        self.stdout.write(json.dumps(counts,sort_keys=True))

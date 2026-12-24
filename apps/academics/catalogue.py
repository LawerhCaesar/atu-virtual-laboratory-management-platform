"""Reviewed ATU choices for registration; these never grant academic access."""
import json
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def registration_catalogue():
    return json.loads((Path(__file__).parent / "data/atu_catalogue_2026_2027.json").read_text())


def available_catalogue():
    """Intersect the active database rows with reviewed, unchanged relationships."""
    from .models import Programme
    data = registration_catalogue()
    faculties = {f["id"]: f for f in data["faculties"]}
    departments = {d["id"]: d for d in data["departments"]}
    rows = {p.catalogue_id: p for p in Programme.objects.filter(
        available_for_registration=True, catalogue_id__isnull=False
    ).select_related("department__faculty", "school")}
    choices = []
    for item in data["programmes"] + data.get("additional_programmes", []):
        p = rows.get(item["id"])
        if not p or p.name != item["name"] or p.award != item["qualification"]:
            continue
        if item.get("school_direct"):
            if p.department_id or not p.school_id:
                continue
            faculty = p.school
        elif item["department_confirmed"] and p.department_id and not p.school_id:
            if p.department.name != departments[item["department"]]["name"]:
                continue
            faculty = p.department.faculty
        else:
            continue
        if faculty.name == faculties[item["faculty"]]["name"]:
            choices.append(dict(id=item["id"], name=p.name, department=item["department"] or "",
                                faculty=item["faculty"], pk=p.pk, faculty_pk=faculty.pk,
                                department_pk=p.department_id, award=p.award,
                                qualification={"DIPLOMA":"DIP","TECHNICIAN":"TECH"}.get(p.award,p.award),
                                checked_on=str(p.source_checked_on)))
    return {"faculties":[f for f in faculties.values() if any(p["faculty"]==f["id"] for p in choices)],
            "departments":[d for d in departments.values() if any(p["department"]==d["id"] for p in choices)],
            "programmes":choices}


def selection_snapshot(faculty_id, department_id, programme_id, catalogue=None):
    data = catalogue or available_catalogue()
    p = next(p for p in data["programmes"] if (p["faculty"], p["department"], p["id"]) ==
             (faculty_id, department_id, programme_id))
    return dict(faculty_id=faculty_id, department_id=department_id, programme_id=programme_id,
                faculty=next(f["name"] for f in data["faculties"] if f["id"]==faculty_id),
                department=next((d["name"] for d in data["departments"] if d["id"]==department_id),""),
                programme=p["name"], award=p["award"], catalogue_reviewed_on=p["checked_on"],
                department_confirmation_required=False)


def requested_structure_initial(user):
    req = user.registration_academics or {}
    for p in available_catalogue()["programmes"]:
        if (p["faculty"],p["department"],p["id"]) == (req.get("faculty_id"),req.get("department_id"),req.get("programme_id")):
            return dict(faculty=p["faculty_pk"],department=p["department_pk"],programme=p["pk"])
    return {}


def validate_catalogue(data):
    """Fail before an import if source relationships or stable identities are invalid."""
    from urllib.parse import urlsplit
    faculties = {item['id']: item for item in data['faculties']}
    departments = {item['id']: item for item in data['departments']}
    programmes = [*data['programmes'], *data.get('additional_programmes', [])]
    if len(faculties) != len(data['faculties']) or len(departments) != len(data['departments']):
        raise ValueError('Duplicate academic structure IDs.')
    if len({item['id'] for item in programmes}) != len(programmes):
        raise ValueError('Duplicate programme IDs.')
    for department in departments.values():
        if department['faculty'] not in faculties:
            raise ValueError('Unknown department faculty.')
    for programme in programmes:
        if not programme['name'] or len(programme['name']) > 180:
            raise ValueError('Invalid programme title.')
        for source in programme['sources']:
            url = urlsplit(data['sources'][source])
            if url.scheme != 'https' or url.hostname != 'atu.edu.gh':
                raise ValueError('Catalogue source must be an official ATU HTTPS page.')
        if programme.get('school_direct') and (programme['department'] or programme['faculty'] not in faculties):
            raise ValueError('Invalid direct school assignment.')
        if programme['department_confirmed']:
            department = departments.get(programme['department'])
            if not department or department['faculty'] != programme['faculty']:
                raise ValueError('Invalid confirmed faculty/programme relationship.')
    return True

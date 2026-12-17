"""Workspace hints affect navigation only; account roles remain authoritative."""
from urllib.parse import urlencode

from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme

from .models import User


WORKSPACES = {
    "administrator": {"role": User.Role.ADMINISTRATOR, "label": "Administrator", "description": "System administration, account approvals and academic coordination.", "code": "AD"},
    "lecturer": {"role": User.Role.LECTURER, "label": "Lecturer", "description": "Teaching, laboratory supervision and assessment.", "code": "LE"},
    "student": {"role": User.Role.STUDENT, "label": "Student", "description": "Practical learning, simulation and engineering discovery.", "code": "ST"},
}


def workspace_hint(request):
    value = request.POST.get("workspace", request.GET.get("role", ""))
    return value if value in WORKSPACES else ""


def access_options(request):
    destination = request.GET.get("next", "")
    if not url_has_allowed_host_and_scheme(destination, allowed_hosts={request.get_host()}, require_https=request.is_secure()):
        destination = ""
    return [{**item, "slug": slug, "login_url": reverse("accounts:login") + "?" + urlencode({"role": slug, **({"next": destination} if destination else {})})}
            for slug, item in WORKSPACES.items()]

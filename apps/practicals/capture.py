"""Browser evidence is student-supplied and separate from signed integration returns."""
import json

from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.http import require_POST

from apps.accounts.decorators import student_required
from apps.auditlog.services import record_event
from apps.core.laboratory import SYSTEM_MODELS

from .models import LabSnapshot, PracticalSubmission
from .services import alert_completion


MODULES = {item["route_name"]: item["title"] for group in SYSTEM_MODELS.values() for item in group}


def available_drafts(user):
    return PracticalSubmission.objects.filter(
        student=user, status=PracticalSubmission.Status.DRAFT, task__status="PUBLISHED",
        task__offering__is_active=True, task__offering__enrollments__student=user,
        task__offering__enrollments__is_active=True, task__due_at__gte=timezone.now(),
        task__lab_route__in=MODULES,
    )


def linked_draft(request, route):
    pk = getattr(request, "GET", {}).get("attempt", "")
    if pk.isascii() and pk.isdigit() and len(pk) <= 18:
        return available_drafts(request.user).filter(task__lab_route=route, pk=pk).select_related("task").first()


def number(value):
    return type(value) in (float, int) and -1e30 <= value <= 1e30


def clean_text(s, limit):
    return isinstance(s, str) and len(s) <= limit and "\x00" not in s and not any(
        0xD800 <= ord(c) <= 0xDFFF for c in s
    )


def valid_fields(fields):
    return isinstance(fields, dict) and 0 < len(fields) <= 160 and all(
        key and clean_text(key, 100) and (number(value) or isinstance(value, bool) or
                                 clean_text(value, 120))
        for key, value in fields.items()
    )


def valid_traces(traces):
    return isinstance(traces, dict) and len(traces) <= 6 and all(
        key and clean_text(key, 100) and isinstance(values, list) and 2 <= len(values) <= 101
        and all(number(x) for x in values) for key, values in traces.items()
    )


@student_required
@require_POST
@transaction.atomic
def save_snapshot(request, submission_id):
    submission = get_object_or_404(
        available_drafts(request.user).select_related("task").select_for_update(of=("self",)),
        pk=submission_id,
    )
    if request.content_type != "application/json" or len(request.body) > 65536:
        return JsonResponse({"error": "Expected up to 64 KB of JSON."}, status=400)
    try:
        data = json.loads(request.body)
    except (ValueError, RecursionError):
        data = None
    if not (isinstance(data, dict) and data.get("module") == submission.task.lab_route
            and valid_fields(data.get("inputs")) and valid_fields(data.get("results"))
            and valid_traces(data.get("traces"))):
        return JsonResponse({"error": "Invalid run or module."}, status=400)
    snapshot, _ = LabSnapshot.objects.update_or_create(
        submission=submission, defaults={key: data[key] for key in ("module", "inputs", "results", "traces")},
    )
    alert_completion(submission)
    record_event(actor=request.user, action="LAB_SNAPSHOT_SAVED", target=submission)
    return JsonResponse({"saved": snapshot.captured_at.isoformat()})

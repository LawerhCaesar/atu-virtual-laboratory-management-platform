from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from django.views.decorators.cache import never_cache

from apps.accounts.decorators import lecturer_required
from apps.auditlog.services import record_event
from apps.reporting.services import _csv_response

from .models import Assessment, PracticalSubmission, PracticalTask, TaskMaterial


@never_cache
@login_required
def material_download(request, pk):
    item = get_object_or_404(TaskMaterial.objects.select_related("task__offering"), pk=pk)
    task, user = item.task, request.user
    if not user.is_platform_active or not task.offering.is_active:
        raise PermissionDenied
    if user.role == user.Role.STUDENT:
        if task.status != task.Status.PUBLISHED or not task.offering.enrollments.filter(
            student=user, is_active=True
        ).exists():
            raise PermissionDenied
    elif user.pk != task.created_by_id or not task.offering.teaching_assignments.filter(
        lecturer=user, is_active=True
    ).exists():
        raise PermissionDenied
    try:
        stream = item.file.open("rb")
    except FileNotFoundError:
        raise Http404
    record_event(actor=user, action="TASK_MATERIAL_DOWNLOADED", target=item, request=request)
    return FileResponse(stream, as_attachment=True, filename=item.original_name, content_type="application/octet-stream")


def progress_data(task):
    now = timezone.now()
    attempts = task.submissions.select_related("assessment", "snapshot").defer(
        "snapshot__inputs", "snapshot__traces", "snapshot__results", "integration_payload",
        "response_text", "output_summary", "parameter_summary",
    ).order_by("attempt_number")
    latest = {s.student_id: s for s in attempts}
    rows, scores = [], []
    submitted = completed = overdue = 0
    status = PracticalSubmission.Status
    for entry in task.offering.enrollments.filter(is_active=True).select_related(
        "student__academic_profile"
    ).order_by("student__full_name", "student_id"):
        s = latest.get(entry.student_id)
        received = bool(s and s.status in (status.SUBMITTED, status.RESUBMITTED, status.ASSESSED))
        snapshot = getattr(s, "snapshot", None)
        ran = bool(snapshot or (s and s.run_status == s.RunStatus.COMPLETED))
        assessment = getattr(s, "assessment", None)
        released = assessment and assessment.status == Assessment.Status.RELEASED
        if received:
            stage = "Graded" if s.status == status.ASSESSED else "Submitted"
            if released and assessment.score is not None:
                scores.append(assessment.score)
        elif not s:
            stage = "Not started"
        elif s.status == status.RETURNED:
            stage = "Revision requested"
        else:
            stage = "Completed" if ran else "In progress"
        late = not received and now > task.due_at
        submitted += received
        completed += received or stage == "Completed"
        overdue += late
        profile = getattr(entry.student, "academic_profile", None)
        rows.append(dict(
            student=entry.student.full_name, index=getattr(profile, "student_or_staff_id", ""),
            attempt=s, stage=stage, late=late, outstanding=not received,
            grade=assessment.score if stage == "Graded" and assessment else None,
            visibility=("Released" if released else "Private") if stage == "Graded" else "",
            captured=snapshot.captured_at if snapshot else (s.run_completed_at if ran else None),
            source="Browser" if snapshot else ("Run record" if ran else ""),
        ))
    total = len(rows)
    return dict(task=task, rows=rows, total=total, submitted=submitted, outstanding=total-submitted,
                completed=completed, overdue=overdue, updated=now, released=len(scores),
                rate=round(100*completed/total, 1) if total else 0,
                submitted_rate=round(100*submitted/total, 1) if total else 0,
                mean=round(sum(scores)/len(scores), 2) if scores else None)


@never_cache
@lecturer_required
def progress(request, task_id):
    task = get_object_or_404(
        PracticalTask.objects.exclude(status=PracticalTask.Status.DRAFT),
        pk=task_id, created_by=request.user, offering__is_active=True,
        offering__teaching_assignments__lecturer=request.user, offering__teaching_assignments__is_active=True,
    )
    data = progress_data(task)
    if request.GET.get("format") == "csv":
        record_event(actor=request.user, action="TASK_PROGRESS_EXPORTED", target=task, request=request)
        return _csv_response(
            f"task-{task.pk}-progress.csv",
            ["Course", "Task", "Deadline", "Student", "Index", "Attempt", "Progress", "Overdue",
             "Run completed", "Run source", "Submitted", "Score", "Maximum", "Visibility"],
            ((task.offering.course.code, task.title, task.due_at, r["student"], r["index"],
              getattr(r["attempt"], "attempt_number", None), r["stage"], r["late"], r["captured"], r["source"],
              getattr(r["attempt"], "submitted_at", None), r["grade"], task.max_score, r["visibility"])
             for r in data["rows"]),
        )
    if request.GET.get("outstanding"):
        data["rows"] = [r for r in data["rows"] if r["outstanding"]]
    template = "progress_table" if request.GET.get("fragment") else "progress"
    return render(request, f"practicals/{template}.html", data)

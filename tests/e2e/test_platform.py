import json
from pathlib import Path

import pytest
from django.urls import reverse
from playwright.sync_api import expect

from apps.accounts.models import User
from apps.core.models import AdministratorNotice, SupportRequest
from apps.practicals.models import Assessment


pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]


def sign_in(page, base_url, email, password="DemoPass!742"):
    page.goto(f"{base_url}/accounts/login/")
    page.get_by_label("Email address or index number", exact=True).fill(email)
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page).to_have_url(f"{base_url}/dashboard/")


def sign_out(page):
    page.get_by_role("button", name="Sign out", exact=True).click()


def test_registration_is_pending_and_administrator_is_not_public(page, demo_records, live_server):
    base = live_server.url
    from django.core.management import call_command
    call_command("import_atu_catalogue",apply=True)
    page.goto(f"{base}/accounts/register/")
    assert page.get_by_label("Role", exact=True).locator("option").all_text_contents() == ["Student", "Lecturer"]
    page.get_by_label("Full name", exact=True).fill("E2E Pending Student")
    page.get_by_label("Course", exact=True).select_option("MTECH")
    page.get_by_label("Faculty / school", exact=True).select_option("engineering")
    page.get_by_label("Department", exact=True).select_option("mechanical")
    page.get_by_label("Programme", exact=True).select_option("mtech-food-and-bioprocess-engineering")
    page.get_by_label("Username (index number)", exact=True).fill("01181429M")
    page.get_by_label("Email", exact=True).fill("e2e-pending@example.edu")
    page.get_by_label("Password", exact=True).fill("E2EPassword!842")
    page.get_by_label("Password confirmation", exact=True).fill("E2EPassword!842")
    page.get_by_role("button", name="Submit registration").click()
    user = User.objects.get(email="e2e-pending@example.edu")
    assert user.approval_status == User.ApprovalStatus.PENDING
    assert not user.is_staff
    page.goto(f"{base}/accounts/login/")
    page.get_by_label("Email address or index number").fill(user.email)
    page.get_by_label("Password", exact=True).fill("E2EPassword!842")
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page.get_by_text("Your account is awaiting administrator approval.", exact=True)).to_be_visible()


def test_student_submission_and_private_grade_release(page, demo_records, live_server):
    base = live_server.url
    submission = demo_records["draft"]
    sign_in(page, base, demo_records["student"].email)
    page.goto(base + reverse("practicals:submission_workspace", args=[submission.pk]))
    page.get_by_label("Response text", exact=True).fill("Synthetic E2E diagnostic interpretation; not a research result.")
    page.get_by_role("button", name="Save draft", exact=True).click()
    page.get_by_label("File", exact=True).set_input_files({"name": "parameters.csv", "mimeType": "text/csv", "buffer": b"parameter,value\nspeed,30\n"})
    page.get_by_role("button", name="Add evidence file").click()
    expect(page.get_by_role("link", name="parameters.csv")).to_be_visible()
    page.get_by_role("button", name="Submit attempt", exact=True).click()
    submission.refresh_from_db()
    assert submission.status == submission.Status.SUBMITTED
    assert page.goto(base + reverse("practicals:submission_workspace", args=[submission.pk])).url.endswith(f"/assigned/{submission.task_id}/")
    sign_out(page)

    sign_in(page, base, demo_records["lecturer"].email)
    page.goto(base + reverse("practicals:submission_review", args=[submission.pk]))
    page.get_by_label("Score", exact=True).fill("78.50")
    page.get_by_label("Feedback", exact=True).fill("Synthetic E2E feedback.")
    page.get_by_role("button", name="Save assessment", exact=True).click()
    assessment = Assessment.objects.get(submission=submission)
    assert assessment.status == Assessment.Status.DRAFT
    sign_out(page)

    sign_in(page, base, demo_records["student"].email)
    assert page.goto(base + reverse("practicals:result_detail", args=[assessment.pk])).status == 404
    page.goto(f"{base}/dashboard/")
    sign_out(page)
    sign_in(page, base, demo_records["lecturer"].email)
    page.goto(base + reverse("practicals:submission_review", args=[submission.pk]))
    page.get_by_role("button", name="Release to student", exact=True).click()
    sign_out(page)
    sign_in(page, base, demo_records["student"].email)
    page.goto(base + reverse("practicals:result_detail", args=[assessment.pk]))
    expect(page.get_by_text("78.50", exact=False)).to_be_visible()


def test_admin_reports_and_one_time_password_reset(page, demo_records, live_server):
    base = live_server.url
    sign_in(page, base, demo_records["administrator"].email)
    page.goto(f"{base}/reports/")
    expect(page.get_by_role("heading", name="Reports and exports", exact=True)).to_be_visible()
    with page.expect_download() as download:
        page.get_by_role("link", name="Export users CSV").click()
    assert download.value.suggested_filename == "atu-users.csv"
    page.goto(base + reverse("accounts:admin_password_reset", args=[demo_records["student"].pk]))
    expect(page.get_by_role("heading", name="Reset account password?", exact=True)).to_be_visible()
    page.get_by_role("button", name="Confirm password reset").click()
    temporary = page.locator("#temporary-password").input_value().strip()
    assert temporary
    sign_out(page)
    page.goto(f"{base}/accounts/login/")
    page.get_by_label("Email address or index number").fill(demo_records["student"].email)
    page.get_by_label("Password", exact=True).fill(temporary)
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page).to_have_url(f"{base}/accounts/password/change/")
    demo_records["student"].refresh_from_db()
    assert demo_records["student"].must_change_password


@pytest.mark.parametrize("role,path", [
    (None, "/"), (None, "/accounts/login/"), (None, "/accounts/register/"),
    ("administrator", "/dashboard/"), ("administrator", "/reports/"),
    ("administrator", "/reports/audit/"), ("administrator", "/accounts/manage/"),
    ("lecturer", "/dashboard/"), ("lecturer", "/practicals/tasks/new/"),
    ("lecturer", "review"), ("lecturer", "progress"),
    ("student", "/dashboard/"), ("student", "draft"),
    (None, "/help/"), ("student", "/help/"),
    ("administrator", "/management/settings/"),
    ("administrator", "/management/notices/"),
    ("administrator", "/management/notices/new/"),
    ("administrator", "notice-preview"),
    ("administrator", "/management/support/"),
    ("administrator", "support-review"),
    ("administrator", "/practicals/resources/"),
    ("administrator", "resource-edit"),
    ("administrator", "resource-revision"),
    ("administrator", "resource-disable"),
    ("administrator", "account-suspend"),
])
@pytest.mark.parametrize("width", [1280, 390])
def test_accessibility_and_responsive_layout(page, demo_records, live_server, role, path, width, request):
    base = live_server.url
    if role:
        sign_in(page, base, demo_records[role].email)
    if path == "draft":
        path = reverse("practicals:submission_workspace", args=[demo_records["draft"].pk])
    elif path == "progress":
        path = reverse("practicals:progress", args=[demo_records["draft"].task_id])
    elif path == "review":
        path = reverse("practicals:submission_review", args=[demo_records["review"].pk])
    elif path == "notice-preview":
        path = reverse("core:notice_detail", args=[demo_records["notice"].pk])
    elif path == "support-review":
        path = reverse("core:support_review", args=[demo_records["support"].pk])
    elif path == "resource-edit":
        path = reverse("practicals:resource_edit", args=[demo_records["resource"].pk])
    elif path == "resource-revision":
        path = reverse("practicals:resource_revision", args=[demo_records["resource"].pk])
    elif path == "resource-disable":
        path = reverse("practicals:resource_availability", args=[demo_records["resource"].pk, "disable"])
    elif path == "account-suspend":
        path = reverse("accounts:account_availability", args=[demo_records["student"].pk, "suspend"])
    page.set_viewport_size({"width": width, "height": 900})
    page.goto(base + path)
    expect(page.locator("main h1")).to_be_visible()
    if path == "/":
        page.keyboard.press("Tab")
        expect(page.get_by_role("link", name="Skip to main content")).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.locator("main")).to_be_focused()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Page overflows the viewport."
    assert page.evaluate(r"""() => [...document.querySelectorAll('[aria-describedby]')].every(field => field.getAttribute('aria-describedby').split(/\s+/).every(id => document.getElementById(id)))"""), "A form description points to a missing element."
    assert page.evaluate("""() => [...document.querySelectorAll('.atu-form-field input, .atu-form-field select, .atu-form-field textarea')].every(field => field.getBoundingClientRect().right <= field.parentElement.getBoundingClientRect().right + 1)"""), "A form field overflows its container."
    page.add_script_tag(path=str(Path("node_modules/axe-core/axe.min.js").resolve()))
    result = page.evaluate("""async () => await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']}})""")
    artifact = Path("test-results/accessibility") / f"{request.node.name}.json"
    artifact.parent.mkdir(parents=True, exist_ok=True)
    artifact.write_text(json.dumps(result, indent=2), encoding="utf-8")
    page.screenshot(path=str(artifact.with_suffix(".png")), full_page=True)
    assert not result["violations"], json.dumps(result["violations"], indent=2)


def test_administrator_resource_lifecycle(page, demo_records, live_server):
    base = live_server.url
    resource = demo_records["resource"]
    sign_in(page, base, demo_records["administrator"].email)
    page.goto(base + reverse("practicals:resource_edit", args=[resource.pk]))
    page.get_by_label("Title", exact=True).fill("Updated synthetic resource")
    page.get_by_role("button", name="Save draft resource", exact=True).click()
    resource.refresh_from_db()
    assert resource.title == "Updated synthetic resource" and resource.status == "DRAFT"
    page.get_by_role("row").filter(has_text=resource.title).get_by_role("button", name="Approve", exact=False).click()
    resource.refresh_from_db()
    assert resource.status == "APPROVED"
    page.goto(base + reverse("practicals:resource_availability", args=[resource.pk, "disable"]))
    page.get_by_label("Reason", exact=True).fill("Synthetic maintenance check")
    page.get_by_role("checkbox").check()
    page.get_by_role("button", name="Confirm disable", exact=True).click()
    resource.refresh_from_db()
    assert resource.status == "ARCHIVED"
    page.goto(base + reverse("practicals:resource_availability", args=[resource.pk, "restore"]))
    page.get_by_label("Reason", exact=True).fill("Synthetic check completed")
    page.get_by_role("checkbox").check()
    page.get_by_role("button", name="Confirm restore", exact=True).click()
    resource.refresh_from_db()
    assert resource.status == "DRAFT" and resource.approved_by is None


def test_administrator_notice_preview_and_delivery(page, demo_records, live_server):
    base = live_server.url
    sign_in(page, base, demo_records["administrator"].email)
    page.goto(base + reverse("core:notice_create"))
    page.get_by_label("Title", exact=True).fill("Synthetic browser notice")
    page.get_by_label("Message", exact=True).fill("Example platform guidance.")
    page.get_by_label("Audience", exact=True).select_option("STUDENT")
    page.get_by_label("Link", exact=True).fill("/help/")
    page.get_by_role("button", name="Save and preview notice", exact=True).click()
    notice = AdministratorNotice.objects.get(title="Synthetic browser notice")
    assert not notice.deliveries.exists()
    page.get_by_role("button", name="Confirm and send notice", exact=True).click()
    assert notice.deliveries.filter(recipient=demo_records["student"]).exists()
    sign_out(page)
    sign_in(page, base, demo_records["student"].email)
    page.goto(base + reverse("core:notification_list"))
    page.get_by_role("link").filter(has_text="Synthetic browser notice").click()
    expect(page).to_have_url(base + "/help/")
    assert notice.deliveries.get(recipient=demo_records["student"]).read_at is not None


def test_support_response_is_visible_to_request_owner(page, demo_records, live_server):
    base = live_server.url
    sign_in(page, base, demo_records["student"].email)
    page.goto(base + "/help/")
    page.get_by_label("Subject", exact=True).fill("Synthetic browser support")
    page.get_by_label("Message", exact=True).fill("Example practical question.")
    page.get_by_role("button", name="Submit support request", exact=True).click()
    ticket = SupportRequest.objects.get(subject="Synthetic browser support")
    sign_out(page)
    sign_in(page, base, demo_records["administrator"].email)
    page.goto(base + reverse("core:support_review", args=[ticket.pk]))
    page.get_by_label("Status", exact=True).select_option("RESOLVED")
    page.get_by_label("Response", exact=True).fill("Synthetic answer: open the assigned task.")
    page.get_by_role("button", name="Save response and notify account", exact=True).click()
    sign_out(page)
    sign_in(page, base, demo_records["student"].email)
    page.goto(base + "/help/")
    expect(page.get_by_text("Synthetic answer: open the assigned task.", exact=True)).to_be_visible()


def test_lecturer_material_to_live_lab_and_review(page, demo_records, live_server):
    from datetime import timedelta
    from django.utils import timezone
    from apps.practicals.models import PracticalTask

    base = live_server.url
    lecturer, student = demo_records["lecturer"], demo_records["student"]
    sign_in(page, base, lecturer.email)
    page.goto(base + reverse("practicals:task_create"))
    page.locator("#id_offering").select_option(str(demo_records["draft"].task.offering_id))
    for name, text in {
        "title": "Measured steering", "instructions": "Run the steering model.",
        "question": "Explain yaw.", "evidence_requirements": "Attach a CSV.",
        "due_at": (timezone.localtime() + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M"),
        "max_score": "100",
    }.items():
        page.locator("#id_" + name).fill(text)
    page.locator("#id_lab_route").select_option("core:steering_response")
    page.locator("#id_files").set_input_files({"name": "angles.csv", "mimeType": "text/csv", "buffer": b"angle\n10\n"})
    page.get_by_role("button", name="Save draft task").click()
    expect(page).to_have_url(base + reverse("practicals:lecturer_task_list"))
    row = page.locator("tr").filter(has_text="Measured steering")
    row.get_by_text("Publish", exact=True).click()
    row.get_by_text("Class progress").click()
    expect(page.get_by_text("Not started").first).to_be_visible()
    task = PracticalTask.objects.get(title="Measured steering")
    sign_out(page)
    sign_in(page, base, student.email)
    page.goto(base + reverse("practicals:student_task_detail", args=[task.pk]))
    with page.expect_download() as download:
        page.get_by_text("angles.csv").click()
    assert download.value.path().read_bytes() == b"angle\n10\n"
    page.get_by_role("button", name="Start submission").click()
    page.get_by_text("Launch Vehicle Steering Response").click()
    page.locator("#tour-close").click()
    page.locator("#steering-run").click()
    expect(page.locator("#task-capture")).to_contain_text("Run saved", timeout=15000)
    page.get_by_text("Return to draft").click()
    expect(page.locator("figure svg").first).to_be_visible()
    page.locator("#id_response_text").fill("Recorded yaw response.")
    page.get_by_role("button", name="Save draft", exact=True).click()
    page.locator("#id_file").set_input_files({"name": "result.csv", "mimeType": "text/csv", "buffer": b"yaw\n1\n"})
    page.get_by_role("button", name="Add evidence file").click()
    page.get_by_role("button", name="Submit attempt").click()
    sign_out(page)
    sign_in(page, base, lecturer.email)
    page.goto(base + reverse("core:notification_list"))
    page.get_by_text("Submitted · Measured steering").click()
    expect(page.locator("figure svg").first).to_be_visible()
    page.locator("#id_score").fill("84")
    page.locator("#id_feedback").fill("Good work")
    page.get_by_role("button", name="Save assessment").click()
    page.get_by_text("Release to student").click()
    page.goto(base + reverse("practicals:progress", args=[task.pk]))
    expect(page.get_by_text("Graded", exact=True)).to_be_visible()
    with page.expect_download() as report:
        page.get_by_text("Download class CSV").click()
    assert b"84.00,100.00,Released" in report.value.path().read_bytes()


@pytest.mark.parametrize("module,control", [
    ("brakelab", "#brake-run"), ("wheel_slip", "#ws-run"), ("bless", "#bless-run"),
    ("engine_live_data", "#engine-run"), ("battery_energy", "#battery-run"),
    ("fuel_delivery", "#fuel-run"), ("ect", "#timeline"), ("series_parallel", "#sp-run"),
    ("p2_hybrid", "#p2-run"), ("micro_hybrid", "#micro-save"), ("micro_hybrid", "#ev-cursor"),
    ("engine_generator", "#eg-run"), ("edward", "[data-run]"), ("yankson", "#ys-long"),
])
def test_student_lab_capture(page, demo_records, live_server, module, control):
    from apps.practicals.models import LabSnapshot

    draft = demo_records["draft"]
    task = draft.task
    task.lab_route = "core:" + module
    task.save(update_fields=["lab_route"])
    page.emulate_media(reduced_motion="reduce")
    sign_in(page, live_server.url, demo_records["student"].email)
    page.goto(live_server.url + reverse(task.lab_route) + f"?attempt={draft.pk}")
    page.locator("#tour-close").click()
    page.set_default_timeout(10000)
    if control == "#micro-save":
        page.locator("#ev-mode").select_option("comparison")
    if module == "battery_energy":
        page.locator("#battery-input-durationS").fill("3")
    if module == "fuel_delivery":
        page.get_by_label("Simulation duration (s)", exact=True).fill("5")
    if module == "edward":
        expect(page.locator(".status")).to_contain_text("Ready", timeout=60000)
    if module == "yankson":
        page.locator("#ye-record").wait_for(state="attached")
        page.locator("#ys-workbench details.ys-input-group").evaluate_all("items=>items.forEach(el=>el.open=true)")
    assert not LabSnapshot.objects.filter(submission=draft).exists()
    if control == "#ev-cursor":
        page.locator(control).press("End")
    elif module == "ect":
        page.locator(control).fill("12000")
    else:
        page.locator(control).click()
    if module == "engine_live_data":
        page.wait_for_function("document.querySelector('#engine-export').disabled === false")
        page.locator("#engine-pause").click()
    expect(page.locator("#task-capture")).to_contain_text("Run saved", timeout=30000)
    run = LabSnapshot.objects.get(submission=draft)
    assert run.module == task.lab_route and run.inputs and run.results
    assert demo_records["lecturer"].notifications.filter(title__startswith="Run completed").count() == 1


def test_progress_refresh_shows_deadline_change(page, demo_records, live_server):
    from django.utils import timezone

    task = demo_records["draft"].task
    sign_in(page, live_server.url, demo_records["lecturer"].email)
    page.clock.install()
    page.goto(live_server.url + reverse("practicals:progress", args=[task.pk]) + "?outstanding=1")
    expect(page.get_by_text("0 overdue")).to_be_visible()
    task.due_at = timezone.now()
    task.save(update_fields=["due_at"])
    page.clock.run_for(20100)
    expect(page.get_by_text("1 overdue")).to_be_visible()
    expect(page.locator("tbody tr")).to_have_count(1)

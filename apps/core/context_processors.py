def notification_summary(request):
    if not request.user.is_authenticated:
        return {}
    return {
        "unread_notification_count": request.user.notifications.filter(read_at__isnull=True).count()
    }


def simulation_walkthrough(request):
    """Registered simulations receive the shared guide without template duplication."""
    if not request.user.is_authenticated or not request.user.is_platform_active:
        return {}
    match = getattr(request, "resolver_match", None)
    route = getattr(match, "view_name", None)
    if not route:
        return {}
    from .laboratory import SYSTEM_MODELS
    from .vehicle_baseline import VEHICLE_BASELINE
    from .module_students import student_profile

    for models in SYSTEM_MODELS.values():
        for model in models:
            if model["route_name"] == route:
                from apps.practicals.capture import linked_draft
                return {"lab_attempt": linked_draft(request, route), "walkthrough_module": {"route": route, "name": model["title"], "user_id": str(request.user.pk)},
                        "vehicle_baseline": VEHICLE_BASELINE,
                        "module_student": student_profile(route, model["title"]),
                        "platform_deployment": deployment_metadata()}
    return {}


def deployment_metadata():
    """Public release provenance only; never expose environment secrets."""
    import os
    return {
        "commit": os.environ.get("RENDER_GIT_COMMIT") or None,
        "branch": os.environ.get("RENDER_GIT_BRANCH") or None,
        "environment": "render" if os.environ.get("RENDER") == "true" else "local",
    }

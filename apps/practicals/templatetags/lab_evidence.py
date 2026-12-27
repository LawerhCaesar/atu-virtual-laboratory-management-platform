from django import template

from apps.practicals.capture import MODULES

register = template.Library()


@register.filter
def lab_name(route):
    return MODULES.get(route, "")


@register.filter
def chart_points(series):
    low, high = min(series), max(series)
    return " ".join(
        f"{300*i/(len(series)-1):.2f},{55-50*(value-low)/(high-low) if high > low else 30:.2f}"
        for i, value in enumerate(series)
    )

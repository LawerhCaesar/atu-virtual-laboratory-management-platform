import pytest
from playwright.sync_api import expect

pytestmark = [pytest.mark.e2e, pytest.mark.django_db(transaction=True)]


@pytest.mark.parametrize("preference", ["reduce", "no-preference"])
def test_interface_motion_is_progressive_and_respects_preferences(page, live_server, preference):
    page.emulate_media(reduced_motion=preference)
    page.goto(live_server.url + "/")
    title = page.locator("#welcome-title")
    expect(title).to_be_visible()
    page.wait_for_function("window.WelcomeStories")
    before = page.evaluate("WelcomeStories.current.id")
    page.locator("#learning-next").click()
    page.wait_for_function("id => WelcomeStories.current.id !== id && !WelcomeStories.pending", arg=before)
    name = page.locator("#story-image").evaluate("element => getComputedStyle(element).animationName")
    assert name == ("none" if preference == "reduce" else "story-reveal")
    page.get_by_role("link", name="Sign in / Sign up", exact=True).click()
    page.locator('[data-workspace="student"]').click()
    expect(page.get_by_role("heading", name="Sign in", exact=True)).to_be_visible()
    email = page.get_by_label("Email address or index number", exact=True)
    email.fill("motion-test@example.test")
    page.get_by_label("Password", exact=True).focus()
    expect(email).to_have_value("motion-test@example.test")
    if preference == "reduce":
        assert page.locator(".access-layout").evaluate("e => getComputedStyle(e).animationName") == "none"
        assert page.get_by_role("button", name="Sign in", exact=True).evaluate("e => getComputedStyle(e).transitionDuration") == "0s"

from unittest.mock import Mock

import pytest

from backend.server import DASHBOARD_HTML, SleepWealthHandler


@pytest.mark.parametrize("path", ["/", "/welcome", "/welcome?source=home"])
def test_welcome_is_public_information_without_authority(path):
    request = Mock()
    request.path = path
    SleepWealthHandler.do_GET(request)
    request._send_html.assert_called_once()
    html = request._send_html.call_args.args[0]
    assert 'id="welcome-door"' in html
    assert 'href="/lab"' in html
    assert "No real money" in html
    assert "No account is required" in html
    assert "<form" not in html
    assert "<script" not in html
    request._send_json.assert_not_called()


def test_lab_remains_available_and_links_back():
    request = Mock()
    request.path = "/lab"
    SleepWealthHandler.do_GET(request)
    request._send_html.assert_called_once_with(DASHBOARD_HTML)
    assert 'href="/welcome"' in DASHBOARD_HTML


def test_health_is_not_intercepted_by_welcome():
    request = Mock()
    request.path = "/health"
    SleepWealthHandler.do_GET(request)
    request._send_html.assert_not_called()
    payload = request._send_json.call_args.args[0]
    assert payload["live_execution"] is False
    assert payload["broker"] == "mock"

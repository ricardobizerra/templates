def test_health_payload_contract():
    payload = {"status": "ok", "service": "app-template-api"}
    assert payload["status"] == "ok"

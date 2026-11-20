import urllib.request
import json
import sys

BASE_URL = "http://127.0.0.1:8000"

def run_test(name, fn):
    try:
        fn()
        print(f"PASS: {name}")
        return True
    except Exception as e:
        print(f"FAIL: {name} -> {e}")
        return False

def test_bus_live_default():
    url = f"{BASE_URL}/api/tracking/bus-live"
    with urllib.request.urlopen(url) as res:
        assert res.status == 200, f"Status code: {res.status}"
        data = json.loads(res.read().decode())
        assert "bus" in data, "Missing 'bus'"
        assert "all_active_buses" in data, "Missing 'all_active_buses'"
        assert "fleet_summary" in data, "Missing 'fleet_summary'"
        assert len(data["all_active_buses"]) == 5, f"Expected 5 active buses, got {len(data['all_active_buses'])}"
        
        # Verify NO maintenance buses
        for b in data["all_active_buses"]:
            assert b.get("status_bus") == "Active", f"Bus {b.get('bus_id')} is not Active!"
            assert "Maintenance" not in b.get("status_bus", ""), f"Maintenance bus found in fleet: {b}"

def test_bus_live_bus2():
    url = f"{BASE_URL}/api/tracking/bus-live?bus_id=2"
    with urllib.request.urlopen(url) as res:
        assert res.status == 200
        data = json.loads(res.read().decode())
        bus = data["bus"]
        assert bus["bus_id"] == 2, f"Expected bus_id 2, got {bus['bus_id']}"
        assert bus["route_name"] == "Route A2 Swamimalai", f"Expected Route A2, got {bus['route_name']}"
        assert bus["capacity"] == 40, f"Expected capacity 40, got {bus['capacity']}"
        assert bus["driver_name"] == "R. Shanmugam"

def test_advance_bus():
    url = f"{BASE_URL}/api/tracking/advance-bus"
    req = urllib.request.Request(
        url,
        data=json.dumps({"bus_id": 1}).encode(),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as res:
        assert res.status == 200
        data = json.loads(res.read().decode())
        assert data["status"] == "advanced"
        assert "current_passengers" in data
        assert "available_seats" in data

def test_student_gps():
    url = f"{BASE_URL}/api/tracking/student-gps"
    payload = {
        "user_id": 2,
        "user_name": "Afsal (Student)",
        "lat": 10.9631,
        "lng": 79.3855,
        "accuracy": 8.0,
        "speed": 0.2,
        "is_sharing": True,
        "boarding_confirmed": False
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as res:
        assert res.status == 200
        data = json.loads(res.read().decode())
        assert "travel_status" in data
        assert "confidence_pct" in data
        assert data["travel_status"] in [
            "At Home", "Walking Towards Bus Stop", "Waiting at Bus Stop",
            "Bus Approaching", "Boarded the Bus", "Travelling in Bus", "Reached School"
        ]

def test_dashboard_summary():
    url = f"{BASE_URL}/api/tracking/dashboard-summary"
    with urllib.request.urlopen(url) as res:
        assert res.status == 200
        data = json.loads(res.read().decode())
        assert "admin" in data
        assert "driver" in data
        assert "student" in data
        assert data["admin"]["active_buses"] == 5

if __name__ == "__main__":
    tests = [
        ("Bus Live Default & 5 Active Fleet Filtering", test_bus_live_default),
        ("Bus Live Selection (Bus ID 2 - Route A2 Swamimalai)", test_bus_live_bus2),
        ("Advance Bus Along Corridor", test_advance_bus),
        ("Student GPS AI Travel Classifier", test_student_gps),
        ("Dashboard Summary for Admin, Driver, and Student", test_dashboard_summary)
    ]
    all_ok = True
    for name, fn in tests:
        if not run_test(name, fn):
            all_ok = False
    if all_ok:
        print("\nALL 5 TESTS PASSED SUCCESSFULLY!")
        sys.exit(0)
    else:
        print("\nSOME TESTS FAILED!")
        sys.exit(1)

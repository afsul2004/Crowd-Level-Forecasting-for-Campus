import urllib.request
import urllib.parse
import json
import sys

BASE_URL = "http://127.0.0.1:8000"

def get(path):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url)
    with urllib.request.urlopen(req, timeout=10) as res:
        return res.status, json.loads(res.read().decode())

def post(path, body):
    url = f"{BASE_URL}{path}"
    data = json.dumps(body).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as res:
        return res.status, json.loads(res.read().decode())

def delete(path):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, method="DELETE")
    with urllib.request.urlopen(req, timeout=10) as res:
        return res.status, json.loads(res.read().decode())

def main():
    print("=" * 60)
    print("STARTING FULL SITE-WIDE INTEGRATION TEST SUITE")
    print("=" * 60)
    
    passed = 0
    failed = 0
    test_results = []

    def record_test(name, success, msg=""):
        nonlocal passed, failed
        if success:
            passed += 1
            print(f" [PASS] {name}")
            test_results.append((name, "PASS", msg))
        else:
            failed += 1
            print(f" [FAIL] {name}: {msg}")
            test_results.append((name, "FAIL", msg))

    # Test 1: System Health
    try:
        status, data = get("/api/health")
        record_test("Health Endpoint (/api/health)", status == 200 and data.get("status") == "healthy")
    except Exception as e:
        record_test("Health Endpoint (/api/health)", False, str(e))

    # Test 2: Bus Routes API
    try:
        status, data = get("/api/Busroot")
        is_valid = status == 200 and isinstance(data, list) and len(data) >= 5
        record_test("Bus Routes API (/api/Busroot)", is_valid, f"Count: {len(data) if isinstance(data, list) else 0}")
    except Exception as e:
        record_test("Bus Routes API (/api/Busroot)", False, str(e))

    # Test 3: Bus Schedules API
    try:
        status, data = get("/api/busschedule")
        is_valid = status == 200 and isinstance(data, list) and len(data) >= 5
        record_test("Bus Schedules API (/api/busschedule)", is_valid, f"Count: {len(data) if isinstance(data, list) else 0}")
    except Exception as e:
        record_test("Bus Schedules API (/api/busschedule)", False, str(e))

    # Test 4: User Directory API
    try:
        status, data = get("/api/checkuser")
        is_valid = status == 200 and isinstance(data, list)
        record_test("User Directory API (/api/checkuser)", is_valid, f"Records: {len(data) if isinstance(data, list) else 0}")
    except Exception as e:
        record_test("User Directory API (/api/checkuser)", False, str(e))

    # Test 5: Passenger Records
    try:
        status, data = get("/api/passenger-records")
        is_valid = status == 200 and isinstance(data, list) and len(data) > 0
        record_test("Passenger Records API (/api/passenger-records)", is_valid, f"Observations: {len(data) if isinstance(data, list) else 0}")
    except Exception as e:
        record_test("Passenger Records API (/api/passenger-records)", False, str(e))

    # Test 6: Crowd Analytics ML Model
    try:
        status, data = get("/api/crowd-analytics")
        is_valid = (
            status == 200 and
            "average_fleet_load" in data and
            "routes_analysis" in data and
            len(data["routes_analysis"]) > 0
        )
        record_test("Crowd Analytics ML Engine (/api/crowd-analytics)", is_valid, f"Analyzed {len(data.get('routes_analysis', []))} routes")
    except Exception as e:
        record_test("Crowd Analytics ML Engine (/api/crowd-analytics)", False, str(e))

    # Test 7: Predict Crowd (Student AI Query)
    created_pred_id = None
    try:
        payload = {
            "route_name": "Route A1 Kumbakonam",
            "travel_date": "2026-11-18",
            "departure_time": "08:30",
            "user_email": "test_student@campus.edu",
            "user_name": "Automated Tester"
        }
        status, data = post("/api/predict-crowd", payload)
        created_pred_id = data.get("id")
        is_valid = (
            status == 200 and
            "crowd_level" in data and
            "occupancy_rate" in data and
            "predicted_passengers" in data and
            created_pred_id is not None
        )
        record_test("Student Crowd Prediction (/api/predict-crowd)", is_valid, f"Predicted: {data.get('crowd_level')} ({data.get('occupancy_rate')}%)")
    except Exception as e:
        record_test("Student Crowd Prediction (/api/predict-crowd)", False, str(e))

    # Test 8: Prediction History Query
    try:
        status, data = get("/api/predictions?email=test_student@campus.edu")
        found = any(p.get("id") == created_pred_id for p in data) if isinstance(data, list) else False
        record_test("Student Prediction History Fetch (/api/predictions)", found, f"History records: {len(data) if isinstance(data, list) else 0}")
    except Exception as e:
        record_test("Student Prediction History Fetch (/api/predictions)", False, str(e))

    # Test 9: Delete Prediction Inquiry
    if created_pred_id:
        try:
            status, data = delete(f"/api/predictions/{created_pred_id}")
            record_test(f"Delete Prediction Entry (/api/predictions/{created_pred_id})", status == 200)
        except Exception as e:
            record_test(f"Delete Prediction Entry (/api/predictions/{created_pred_id})", False, str(e))

    # Test 10: Live Bus Tracking & Strict Active Fleet Filtering
    try:
        status, data = get("/api/tracking/bus-live?bus_id=1")
        active_buses = data.get("all_active_buses", [])
        no_maintenance = all(b.get("status_bus") == "Active" for b in active_buses)
        is_valid = (
            status == 200 and
            len(active_buses) == 5 and
            no_maintenance and
            "fleet_summary" in data and
            data["fleet_summary"]["total_fleet_capacity"] == 225
        )
        record_test("Live Fleet GIS & 5 Active Bus Filter (/api/tracking/bus-live)", is_valid, f"5 Active Buses, 0 Maintenance, Cap: 225")
    except Exception as e:
        record_test("Live Fleet GIS & 5 Active Bus Filter (/api/tracking/bus-live)", False, str(e))

    # Test 11: Dynamic Fleet Selection (Bus 3 - Route B1)
    try:
        status, data = get("/api/tracking/bus-live?bus_id=3")
        bus = data.get("bus", {})
        is_valid = (
            status == 200 and
            bus.get("bus_id") == 3 and
            bus.get("route_name") == "Route B1 Yaravancheri" and
            bus.get("capacity") == 35
        )
        record_test("Dynamic Bus Telemetry Switching (Bus 3)", is_valid, f"{bus.get('route_name')} (Cap: {bus.get('capacity')})")
    except Exception as e:
        record_test("Dynamic Bus Telemetry Switching (Bus 3)", False, str(e))

    # Test 12: Student GPS AI Classifier
    try:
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
        status, data = post("/api/tracking/student-gps", payload)
        is_valid = status == 200 and data.get("travel_status") in ["Waiting at Bus Stop", "Bus Approaching"]
        record_test("Student GPS AI Travel Classifier (/api/tracking/student-gps)", is_valid, f"Status: {data.get('travel_status')} ({data.get('confidence_pct')}%)")
    except Exception as e:
        record_test("Student GPS AI Travel Classifier (/api/tracking/student-gps)", False, str(e))

    # Test 13: Passenger Boarding Event
    try:
        payload = {
            "user_id": 2,
            "user_name": "Afsal (Student)",
            "bus_id": 1,
            "event_type": "BOARD",
            "verified_method": "QR_PASS_SCAN"
        }
        status, data = post("/api/tracking/confirm-boarding", payload)
        is_valid = status == 200 and "current_passengers" in data and "ai_prediction" in data
        record_test("Verified Boarding Confirmation (/api/tracking/confirm-boarding)", is_valid, f"Inside: {data.get('current_passengers')} Passengers")
    except Exception as e:
        record_test("Verified Boarding Confirmation (/api/tracking/confirm-boarding)", False, str(e))

    # Test 14: Bus Route Progression Simulation
    try:
        payload = {"bus_id": 1}
        status, data = post("/api/tracking/advance-bus", payload)
        is_valid = status == 200 and data.get("status") == "advanced" and "current_passengers" in data
        record_test("Simulate Bus Corridor Movement (/api/tracking/advance-bus)", is_valid, f"Advanced to Stop: {data.get('bus', {}).get('current_stop_name')}")
    except Exception as e:
        record_test("Simulate Bus Corridor Movement (/api/tracking/advance-bus)", False, str(e))

    # Test 15: Consolidated Multi-Role Dashboard Summary
    try:
        status, data = get("/api/tracking/dashboard-summary")
        is_valid = (
            status == 200 and
            "admin" in data and
            "driver" in data and
            "student" in data and
            data["admin"]["active_buses"] == 5
        )
        record_test("Multi-Role Dashboard Summary (/api/tracking/dashboard-summary)", is_valid, f"Admin, Driver, Student modules synchronized")
    except Exception as e:
        record_test("Multi-Role Dashboard Summary (/api/tracking/dashboard-summary)", False, str(e))

    print("=" * 60)
    print(f"TEST RUN COMPLETED: {passed} PASSED, {failed} FAILED (TOTAL: {passed + failed})")
    print("=" * 60)

    if failed == 0:
        sys.exit(0)
    else:
        sys.exit(1)

if __name__ == "__main__":
    main()

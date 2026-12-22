"""Owned engineering artwork and public slideshow copy; no external image requests."""
SLIDES = (
    {"key":"ice","code":"ICE","name":"Internal Combustion Engine","title":"From combustion to control.","description":"Explore fuel, temperature, starting and the signals behind engine operation."},
    {"key":"bev","code":"BEV","name":"Battery Electric Vehicle","title":"Follow the electrical drive.","description":"Trace energy from the traction battery through power electronics to the wheels."},
    {"key":"fcev","code":"FCEV","name":"Fuel Cell Electric Vehicle","title":"Hydrogen. Electricity. Motion.","description":"Study fuel-cell range extension, battery use and powertrain efficiency."},
    {"key":"hybrid","code":"HEV","name":"Hybrid Electric Vehicle","title":"Two sources. One coordinated drive.","description":"Discover how engines, generators and electric motors share the demand."},
    {"key":"vd","code":"VD","name":"Vehicle Dynamics","title":"Make sense of motion and grip.","description":"Investigate steering, tyre slip and the feedback behind stable vehicle motion."},
)


def artwork_key(title):
    title = title.casefold()
    for words, key in [(("fuel cell", "fuel-cell", "hydrogen"), "fcev"), (("hybrid",), "hybrid"), (("battery", "electric", "charging", "regenerative"), "bev"), (("dynamics", "steering", "braking", "traction", "tire", "tyre", "suspension", "aerodynamic", "differential"), "vd"), (("engine", "combustion", "fuel", "piston", "ignition", "crankshaft", "camshaft", "thermostat", "throttle", "turbo"), "ice")]:
        if any(word in title for word in words):
            return key
    return "general"


def welcome_stories():
    """Local, reviewed fact/photo pairs. No network calls during page rendering."""
    import json
    from pathlib import Path
    from django.conf import settings
    return json.loads((Path(settings.BASE_DIR) / "static/data/welcome-stories.json").read_text())


def welcome_overviews():
    import json
    from pathlib import Path
    from django.conf import settings
    return json.loads((Path(settings.BASE_DIR) / "static/data/welcome-overviews.json").read_text())

"""Input validation with safe fallback messages (reliability requirement)."""
from __future__ import annotations

import math

LIMITS = {
    "study": (0, 80, "weekly study hours"),
    "sleep": (0, 12, "average nightly sleep hours"),
    "deadlines": (0, 10, "deadlines in the next 14 days"),
    "stress": (0, 10, "stress self-rating"),
}


class InputError(ValueError):
    """Raised when a check-in cannot be processed. Message is user-facing."""


def validate(raw: dict) -> dict:
    """Return cleaned float inputs or raise InputError with a readable message."""
    clean, problems = {}, []
    for key, (lo, hi, label) in LIMITS.items():
        if key not in raw or raw[key] is None or str(raw[key]).strip() == "":
            problems.append(f"Please enter your {label}.")
            continue
        try:
            value = float(raw[key])
        except (TypeError, ValueError):
            problems.append(f"{label.capitalize()} must be a number.")
            continue
        if math.isnan(value) or math.isinf(value):
            problems.append(f"{label.capitalize()} must be a finite number.")
            continue
        if not lo <= value <= hi:
            problems.append(f"{label.capitalize()} must be between {lo} and {hi} (got {value:g}).")
            continue
        if key == "deadlines" and value != int(value):
            problems.append("Number of deadlines must be a whole number.")
            continue
        clean[key] = value
    extra = set(raw) - set(LIMITS)
    if extra:
        problems.append(f"Unexpected fields ignored: {', '.join(sorted(extra))}.")
    if problems and len(clean) < len(LIMITS):
        raise InputError(" ".join(problems))
    return clean

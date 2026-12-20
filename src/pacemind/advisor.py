"""Check-in frame, recommendation rule engine and the end-to-end pipeline."""
from __future__ import annotations

import operator
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path

import yaml

from .fuzzy_engine import RULES_DIR, FuzzyEngine
from .validation import validate

DISCLAIMER = ("PaceMind gives an educational estimate of academic workload strain. "
              "It is not a medical or psychological diagnosis.")

_OPS = {"<": operator.lt, "<=": operator.le, ">": operator.gt,
        ">=": operator.ge, "==": operator.eq}


@dataclass
class CheckInFrame:
    """Frame (slot-filler) representation of one student check-in."""
    study: float
    sleep: float
    deadlines: float
    stress: float
    memberships: dict = field(default_factory=dict)
    risk_score: float | None = None
    risk_level: str | None = None
    fired_rules: list = field(default_factory=list)
    advice: list = field(default_factory=list)
    low_confidence: bool = False
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat(timespec="seconds"))

    def slot(self, name: str):
        return getattr(self, name)


class AdviceEngine:
    def __init__(self, rules_file: Path | None = None):
        data = yaml.safe_load(Path(rules_file or RULES_DIR / "advice_rules.yaml").read_text(encoding="utf-8"))
        self.rules = data["rules"]
        for r in self.rules:
            for slot, op, _ in r["when"]:
                if op not in _OPS:
                    raise ValueError(f"{r['id']}: operator {op} not allowed")
                if slot not in CheckInFrame.__dataclass_fields__:
                    raise ValueError(f"{r['id']}: unknown slot {slot}")

    def recommend(self, frame: CheckInFrame) -> list[dict]:
        out = []
        for r in self.rules:
            if all(_OPS[op](frame.slot(slot), value) for slot, op, value in r["when"]):
                out.append({"id": r["id"], "priority": r["priority"], "advice": r["advice"].strip()})
        return sorted(out, key=lambda a: a["priority"])


class PaceMind:
    """End-to-end pipeline: validate -> fuzzify/infer -> frame -> advice."""

    def __init__(self, fuzzy: FuzzyEngine | None = None, advice: AdviceEngine | None = None):
        self.fuzzy = fuzzy or FuzzyEngine()
        self.advice = advice or AdviceEngine()

    def assess(self, raw: dict) -> CheckInFrame:
        clean = validate(raw)
        result = self.fuzzy.infer(clean)
        frame = CheckInFrame(**clean)
        frame.memberships = result.memberships
        frame.risk_score = result.score
        frame.risk_level = result.level
        frame.fired_rules = [asdict(f) for f in result.fired]
        frame.low_confidence = result.used_default
        frame.advice = self.advice.recommend(frame)
        return frame

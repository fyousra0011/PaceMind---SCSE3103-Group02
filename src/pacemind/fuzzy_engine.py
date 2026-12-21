"""Mamdani fuzzy inference engine for PaceMind.

Membership functions are built with scikit-fuzzy. Inference is implemented
explicitly (AND = min, implication = min clipping, aggregation = max,
centroid defuzzification) so that every intermediate value can be shown to
the user as an explanation.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import skfuzzy as fuzz
import yaml

RULES_DIR = Path(__file__).resolve().parents[1] / "rules"   # src/rules

# ---------------------------------------------------------------------------
# Linguistic variables. Parameters are (shape, points).
# Anchors: MQA (2017) 1 credit = 40 notional learning hours, so an 18-credit
# semester of ~16 weeks is about 45 h/week (full-time load).
# NSF (Hirshkowitz et al., 2015) recommends 7-9 h sleep for young adults.
# ---------------------------------------------------------------------------
VARIABLES: dict[str, dict] = {
    "study": {
        "range": (0, 80), "unit": "hours/week",
        "terms": {
            "light": ("trap", [0, 0, 15, 25]),
            "moderate": ("tri", [20, 32, 45]),
            "heavy": ("trap", [38, 50, 80, 80]),
        },
    },
    "sleep": {
        "range": (0, 12), "unit": "hours/night",
        "terms": {
            "insufficient": ("trap", [0, 0, 5.5, 7]),
            "adequate": ("trap", [6, 7, 9, 10]),
            "excessive": ("trap", [9, 10.5, 12, 12]),
        },
    },
    "deadlines": {
        "range": (0, 10), "unit": "deadlines in 14 days",
        "terms": {
            "few": ("trap", [0, 0, 1, 3]),
            "several": ("tri", [1, 3.5, 6]),
            "many": ("trap", [4.5, 7, 10, 10]),
        },
    },
    "stress": {
        "range": (0, 10), "unit": "self-rating 0-10",
        "terms": {
            "low": ("trap", [0, 0, 2, 4]),
            "medium": ("tri", [3, 5, 7]),
            "high": ("trap", [6, 8, 10, 10]),
        },
    },
}

OUTPUT = {
    "range": (0, 100),
    "terms": {
        "low": ("trap", [0, 0, 20, 40]),
        "moderate": ("tri", [25, 50, 75]),
        "high": ("trap", [60, 80, 100, 100]),
    },
}

# Crisp bands applied to the defuzzified score.
RISK_BANDS = [(0, 35, "Low"), (35, 65, "Moderate"), (65, 100.0001, "High")]

UNIVERSE_STEP = {"study": 0.1, "sleep": 0.01, "deadlines": 0.01, "stress": 0.01}
OUT_UNIVERSE = np.arange(0, 100.01, 0.1)


def _mf(universe: np.ndarray, shape: str, pts: list[float]) -> np.ndarray:
    if shape == "tri":
        return fuzz.trimf(universe, pts)
    if shape == "trap":
        return fuzz.trapmf(universe, pts)
    raise ValueError(f"unknown membership shape {shape}")


def scaled_variables(scale: float = 1.0) -> dict:
    """Return a copy of VARIABLES with every breakpoint scaled (sensitivity tests)."""
    out = {}
    for name, spec in VARIABLES.items():
        lo, hi = spec["range"]
        terms = {}
        for t, (shape, pts) in spec["terms"].items():
            terms[t] = (shape, [float(np.clip(p * scale, lo, hi)) for p in pts])
        out[name] = {**spec, "terms": terms}
    return out


def risk_level(score: float) -> str:
    for lo, hi, label in RISK_BANDS:
        if lo <= score < hi:
            return label
    return "High"


@dataclass
class FiredRule:
    id: str
    antecedent: dict
    consequent: str
    strength: float
    rationale: str
    source: str


@dataclass
class FuzzyResult:
    score: float
    level: str
    memberships: dict          # {variable: {term: degree}}
    fired: list = field(default_factory=list)   # FiredRule, strength > 0
    used_default: bool = False
    aggregated: np.ndarray | None = None


class FuzzyEngine:
    def __init__(self, rules_file: Path | None = None, variables: dict | None = None):
        self.variables = variables or VARIABLES
        rules_file = rules_file or RULES_DIR / "fuzzy_rules.yaml"
        data = yaml.safe_load(Path(rules_file).read_text(encoding="utf-8"))
        self.rules = data["rules"]
        self.default = data["default"]
        self._validate_rules()
        self.universes = {
            v: np.arange(spec["range"][0], spec["range"][1] + UNIVERSE_STEP[v], UNIVERSE_STEP[v])
            for v, spec in self.variables.items()
        }
        self.out_mfs = {t: _mf(OUT_UNIVERSE, s, p) for t, (s, p) in OUTPUT["terms"].items()}

    def _validate_rules(self) -> None:
        ids = set()
        for r in self.rules:
            if r["id"] in ids:
                raise ValueError(f"duplicate rule id {r['id']}")
            ids.add(r["id"])
            for var, term in r["if"].items():
                if var not in self.variables or term not in self.variables[var]["terms"]:
                    raise ValueError(f"{r['id']}: unknown antecedent {var}={term}")
            if r["then"] not in OUTPUT["terms"]:
                raise ValueError(f"{r['id']}: unknown consequent {r['then']}")

    # -- step 1: fuzzification ------------------------------------------------
    def fuzzify(self, inputs: dict) -> dict:
        out = {}
        for var, spec in self.variables.items():
            x = float(inputs[var])
            out[var] = {}
            for term, (shape, pts) in spec["terms"].items():
                mf = _mf(self.universes[var], shape, pts)
                out[var][term] = float(np.round(fuzz.interp_membership(self.universes[var], mf, x), 4))
        return out

    # -- steps 2-4: rule evaluation, implication, aggregation, defuzzification --
    def infer(self, inputs: dict) -> FuzzyResult:
        mu = self.fuzzify(inputs)
        aggregated = np.zeros_like(OUT_UNIVERSE)
        fired = []
        for r in self.rules:
            strength = min(mu[var][term] for var, term in r["if"].items())   # AND = min
            if strength <= 0:
                continue
            clipped = np.fmin(strength, self.out_mfs[r["then"]])            # implication = min
            aggregated = np.fmax(aggregated, clipped)                        # aggregation = max
            fired.append(FiredRule(r["id"], r["if"], r["then"], round(float(strength), 4),
                                   r.get("rationale", ""), r.get("source", "")))
        fired.sort(key=lambda f: f.strength, reverse=True)

        max_strength = max((f.strength for f in fired), default=0.0)
        if max_strength < self.default["min_strength"] or aggregated.sum() == 0:
            score, used_default = float(self.default["score"]), True
        else:
            score, used_default = float(fuzz.defuzz(OUT_UNIVERSE, aggregated, "centroid")), False
        score = round(score, 2)
        return FuzzyResult(score, risk_level(score), mu, fired, used_default, aggregated)

"""PaceMind: explainable academic workload and burnout-risk advisor (PoC)."""
from .advisor import DISCLAIMER, AdviceEngine, CheckInFrame, PaceMind
from .fuzzy_engine import FuzzyEngine, risk_level
from .validation import InputError, validate

__all__ = ["PaceMind", "FuzzyEngine", "AdviceEngine", "CheckInFrame",
           "InputError", "validate", "risk_level", "DISCLAIMER"]
__version__ = "0.1.0"

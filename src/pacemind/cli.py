"""Command-line proof of concept.

Example:
    python -m pacemind.cli --study 42 --sleep 6.5 --deadlines 5 --stress 7
"""
import argparse
import sys

from .advisor import DISCLAIMER, PaceMind
from .validation import InputError


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="PaceMind burnout-risk check-in (PoC)")
    ap.add_argument("--study", required=True, help="weekly study hours (0-80)")
    ap.add_argument("--sleep", required=True, help="average nightly sleep hours (0-12)")
    ap.add_argument("--deadlines", required=True, help="deadlines in next 14 days (0-10)")
    ap.add_argument("--stress", required=True, help="self-rated stress (0-10)")
    a = ap.parse_args(argv)
    try:
        f = PaceMind().assess(vars(a))
    except InputError as e:
        print(f"Input problem: {e}")
        return 2

    print(f"\nBurnout risk score: {f.risk_score:.1f} / 100  ->  {f.risk_level}")
    if f.low_confidence:
        print("  (low confidence: no rule matched strongly; default neutral score used)")
    print("\nFuzzified inputs (degree of membership):")
    for var, terms in f.memberships.items():
        active = ", ".join(f"{t}={d:.2f}" for t, d in terms.items() if d > 0)
        print(f"  {var:<10} {active}")
    print("\nRules that fired (strongest first):")
    for r in f.fired_rules[:6]:
        cond = " AND ".join(f"{k} is {v}" for k, v in r["antecedent"].items())
        print(f"  {r['id']} [{r['strength']:.2f}] IF {cond} THEN risk is {r['consequent']}")
    print("\nRecommendations:")
    for adv in f.advice:
        print(f"  - ({adv['id']}) {adv['advice']}")
    print(f"\n{DISCLAIMER}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())

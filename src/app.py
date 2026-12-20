"""Streamlit PoC interface.  Run:  streamlit run src/app.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import streamlit as st  # noqa: E402

from pacemind import DISCLAIMER, InputError, PaceMind  # noqa: E402
from pacemind.fuzzy_engine import OUT_UNIVERSE  # noqa: E402

st.set_page_config(page_title="PaceMind PoC", layout="centered")
st.title("PaceMind – workload & burnout risk check-in")
st.caption(DISCLAIMER)


@st.cache_resource
def engine():
    return PaceMind()


with st.form("checkin"):
    c1, c2 = st.columns(2)
    study = c1.slider("Weekly study hours", 0.0, 80.0, 35.0, 0.5)
    sleep = c2.slider("Average nightly sleep (hours)", 0.0, 12.0, 7.0, 0.1)
    deadlines = c1.slider("Deadlines in the next 14 days", 0, 10, 3)
    stress = c2.slider("Stress self-rating (0 = none, 10 = extreme)", 0.0, 10.0, 5.0, 0.5)
    submitted = st.form_submit_button("Assess")

if submitted:
    try:
        pm = engine()
        f = pm.assess(dict(study=study, sleep=sleep, deadlines=deadlines, stress=stress))
    except InputError as e:
        st.error(str(e))
        st.stop()

    colour = {"Low": "green", "Moderate": "orange", "High": "red"}[f.risk_level]
    st.metric("Burnout risk score", f"{f.risk_score:.1f} / 100", f.risk_level, delta_color="off")
    st.markdown(f"Risk level: **:{colour}[{f.risk_level}]**")
    if f.low_confidence:
        st.warning("No rule matched strongly. A neutral default score is shown; treat it with caution.")

    st.subheader("Why this result")
    st.write("Degree to which each input belongs to each category:")
    st.table({var: {t: round(d, 2) for t, d in terms.items()} for var, terms in f.memberships.items()})
    st.write("Rules that fired (strongest first):")
    st.table([{"rule": r["id"], "strength": r["strength"],
               "IF": " AND ".join(f"{k} is {v}" for k, v in r["antecedent"].items()),
               "THEN risk is": r["consequent"], "why": r["rationale"]} for r in f.fired_rules])

    agg = pm.fuzzy.infer(dict(study=study, sleep=sleep, deadlines=deadlines, stress=stress)).aggregated
    fig, ax = plt.subplots(figsize=(6, 2.2))
    ax.fill_between(OUT_UNIVERSE, agg, alpha=0.4)
    ax.axvline(f.risk_score, color="k", ls="--", label=f"centroid = {f.risk_score:.1f}")
    ax.set_xlabel("risk score"); ax.set_ylabel("membership"); ax.set_ylim(0, 1.05); ax.legend()
    st.pyplot(fig)

    st.subheader("Recommendations")
    for a in f.advice:
        st.write(f"- {a['advice']}")
    if f.risk_level == "High":
        st.info("You decide what to do with this result. Nothing is shared with anyone.")

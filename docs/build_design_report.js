const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, ImageRun, LevelFormat, PageBreak, Footer, PageNumber,
  ExternalHyperlink, TableLayoutType,
} = require("docx");

const FIG = "/mnt/user-data/outputs/pacemind/docs/figures/";
const FONT = "Times New Roman";
const W = 9026; // A4 text width with 1" margins (11906 - 2*1440)

// ---------- helpers ----------
function runs(text, base = {}) {
  // **bold** inline markup
  const out = [];
  text.split(/(\*\*[^*]+\*\*)/).forEach((t) => {
    if (!t) return;
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else out.push(new TextRun({ text: t, ...base }));
  });
  return out;
}
const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run || {}), spacing: { after: 100, line: 264 }, alignment: opts.align || AlignmentType.JUSTIFIED, ...(opts.p || {}) });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const B = (text, level = 0) => new Paragraph({ numbering: { reference: "bul", level }, children: runs(text), spacing: { after: 50, line: 252 } });
const N = (text) => new Paragraph({ numbering: { reference: "num", level: 0 }, children: runs(text), spacing: { after: 50, line: 252 } });
const Cap = (t) => new Paragraph({ children: [new TextRun({ text: t, italics: true, size: 19 })], alignment: AlignmentType.CENTER, spacing: { before: 60, after: 160 } });

function img(file, widthPx) {
  const buf = fs.readFileSync(FIG + file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const width = widthPx, height = Math.round((h / w) * widthPx);
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80 }, keepNext: true,
    children: [new ImageRun({ type: "png", data: buf, transformation: { width, height },
      altText: { title: file, description: file, name: file } })] });
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(rows, widths, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const fs_ = opts.size || 19;
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: i === 0,
      cantSplit: true,
      children: r.map((c, j) => new TableCell({
        borders, width: { size: widths[j], type: WidthType.DXA },
        shading: i === 0 ? { fill: "1F3864", type: ShadingType.CLEAR, color: "auto" } : (opts.zebra && i % 2 === 0 ? { fill: "F2F2F2", type: ShadingType.CLEAR, color: "auto" } : undefined),
        margins: { top: 50, bottom: 50, left: 90, right: 90 },
        children: String(c).split("\n").map((line) => new Paragraph({ spacing: { after: 0, line: 240 },
          children: runs(line, i === 0 ? { bold: true, color: "FFFFFF", size: fs_ } : { size: fs_ }) })),
      })),
    })),
  });
}
const gap = () => new Paragraph({ spacing: { after: 80 }, children: [] });

// ---------- content ----------
const R = JSON.parse(fs.readFileSync("/mnt/user-data/outputs/pacemind/docs/evaluation/poc_results.json"));
const pct = (x) => (x * 100).toFixed(1) + "%";
const dev = R.development_set, ho = R.heldout_set;

const children = [];
const add = (...xs) => children.push(...xs);

// Title block
add(
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: "FACULTY OF COMPUTING · SEMESTER I, SESSION 2026/27", size: 20 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: "SCSE3103 Cognitive Computing", bold: true, size: 26 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: "Phase 2 – PROJECT DESIGN", bold: true, size: 32 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: "PaceMind: Explainable Academic Workload & Burnout Risk Advisor Using Hybrid Fuzzy Logic and Rule-Based Reasoning", italics: true, size: 23 })] }),
  table([
    ["Item", "Detail"],
    ["Group", "Group 02 · Project short name: PaceMind"],
    ["Members", "Fatima Karim Yousra (A24CS0011) · Farah Maged Abdelkarim (A24CS0010)\nWang Xinju (X26EC0013) · Zeng Yuxi (A24CS4041)"],
    ["Cognitive topics", "Primary: Fuzzy logic (Mamdani FIS). Secondary: Knowledge representation & rule-based reasoning (frames, production rules); Responsible & trustworthy AI"],
    ["Repository / proof of concept", "https://github.com/fyousra0011/PaceMind---SCSE3103-Group02 (PoC v0.1: rules/, src/, tests/, docs/evaluation/)"],
    ["Submission date", "21 December 2026"],
  ], [2300, 6726]),
  gap(),
);

// 1.0
add(H1("1.0 Revised Requirements and Acceptance Criteria"),
  P("The design keeps the scope approved in the proposal: a local, non-clinical decision-support aid that takes four self-reported inputs and returns an explainable burnout-risk estimate with study-pacing advice. Building the proof of concept (PoC) led to three revisions. (1) The rule base grew from the planned 20–25 rules to **26 rules plus a default rule**, after error analysis exposed uncovered input regions (Section 6). (2) Evaluation now uses **two separate synthetic sets** – a development set for calibration and a held-out set that is never used for tuning – so the reported agreement is not inflated. (3) The success criteria were rewritten as numbered, measurable acceptance criteria that can be checked automatically."),
  H2("1.1 Functional and non-functional requirements"),
  table([
    ["ID", "Requirement", "Priority"],
    ["FR1", "Accept weekly study hours (0–80), nightly sleep (0–12 h), deadlines in the next 14 days (0–10, integer) and stress self-rating (0–10).", "Must"],
    ["FR2", "Reject invalid input (out of range, non-numeric, missing, NaN) with a readable message and without crashing or storing anything.", "Must"],
    ["FR3", "Compute a burnout-risk score (0–100) by Mamdani inference and map it to Low (<35), Moderate (35–65) or High (≥65).", "Must"],
    ["FR4", "Explain every result: membership degrees of all inputs, fired rules with strength, source and rationale, and a non-clinical disclaimer.", "Must"],
    ["FR5", "Generate study-pacing and recovery advice from an approved rule list; for High risk, show the counselling suggestion.", "Must"],
    ["FR6", "Provide a what-if view: changing a slider re-runs the assessment immediately.", "Should"],
    ["FR7", "Store check-in history locally only after explicit opt-in; allow the user to delete it.", "Could"],
    ["NFR1", "Run fully offline on a standard laptop (Python 3.11); no paid or external services.", "Must"],
    ["NFR2", "Respond within 1 s per assessment.", "Must"],
    ["NFR3", "Every rule is traceable: unique ID, knowledge source and rationale in a version-controlled YAML file.", "Must"],
    ["NFR4", "Reproducible: pinned dependencies, fixed random seeds for synthetic data, one-command test and evaluation.", "Must"],
  ], [800, 7226, 1000], { zebra: true }),
  gap(),
  H2("1.2 Measurable acceptance criteria"),
  table([
    ["ID", "Criterion (measured on the final prototype)", "PoC status (v0.1)"],
    ["AC1", "100% of automated tests pass; 0 unhandled exceptions over 2,000 random valid inputs.", "Met – 22/22 tests; 0 errors"],
    ["AC2", "Agreement with reference labels ≥ 80% and macro-F1 ≥ 0.75 on the held-out set; no Low↔High confusions.", `Partly – ${pct(ho.fuzzy.agreement)}, F1 ${ho.fuzzy.macro_f1}; 0 Low↔High`],
    ["AC3", "Higher agreement than the crisp-threshold baseline on the same held-out set.", `Met – ${pct(ho.fuzzy.agreement)} vs ${pct(ho.crisp.agreement)}`],
    ["AC4", "Smoothness: in one-input sweeps (0.1 step) the score never jumps more than 10 points.", `Met – max jump ${R.smoothness_sleep_sweep.fuzzy_max_jump.toFixed(1)} (crisp: 25)`],
    ["AC5", "100% of results show memberships, at least one fired rule or a low-confidence flag, and the disclaimer.", "Met (CLI and UI)"],
    ["AC6", "Every rule fires on at least one test profile; default rule used for < 5% of random inputs.", "Met – 26/26 fired; 4.3%"],
    ["AC7", "Mean assessment time < 1 s.", "Met – about 1.3 ms"],
    ["AC8", "System Usability Scale (SUS) mean ≥ 68 from at least 5 volunteer peers.", "Planned (Phase 3)"],
  ], [700, 5426, 2900], { zebra: true }),
  gap(),
);

// 2.0
add(H1("2.0 System Design"),
  H2("2.1 System context"),
  P("The **student** is the only person who enters data and the only one who sees results. **Academic advisors** and the **campus counselling unit** are affected stakeholders but receive nothing automatically: the student may choose to show a result in a consultation. The **project team** owns the knowledge base and is accountable for its content. PaceMind has no connection to university systems, LMS gradebooks or wearables (out of scope), and makes no decision on the student's behalf; it only estimates and suggests."),
  H2("2.2 Component architecture"),
  P("The architecture follows the four-layer cognitive-system model from the course (engagement, cognitive reasoning, knowledge and corpus, data). Knowledge is kept outside the code in YAML files so the rules can be reviewed and changed without touching the inference engine."),
  img("fig_architecture.png", 600),
  Cap("Figure 1. PaceMind component architecture (four layers)"),
  table([
    ["Component", "Responsibility", "Interface (input → output)", "Owner"],
    ["UI / CLI (app.py, cli.py)", "Collect inputs, show score, explanation, advice, disclaimer", "user input → dict{study, sleep, deadlines, stress}", "Farah"],
    ["Validator (validation.py)", "Range, type, integer, NaN checks", "raw dict → clean dict | InputError(message)", "Farah"],
    ["Fuzzy engine (fuzzy_engine.py)", "Fuzzify, evaluate rules, aggregate, defuzzify", "clean dict → FuzzyResult(score, level, memberships, fired)", "Zeng"],
    ["Check-in frame (advisor.py)", "Slot-filler record of one check-in", "FuzzyResult + inputs → CheckInFrame", "Zeng / Fatima"],
    ["Advice engine (advisor.py)", "Forward-chain production rules over frame slots", "CheckInFrame → sorted advice list", "Farah"],
    ["Knowledge files (rules/*.yaml)", "Fuzzy rules R00–R26, advice rules A01–A09", "loaded and schema-checked at start-up", "Zeng / Farah"],
    ["Evaluation (evaluate.py, tests/)", "Baseline, metrics, sweeps, sensitivity, unit tests", "profiles CSV → results JSON/CSV", "Wang"],
  ], [2100, 2550, 3176, 1200], { zebra: true, size: 18 }),
  gap(),
  H2("2.3 Data and knowledge flow"),
  P("Figure 2 traces one check-in. Invalid input stops at the validator, so the engine never sees malformed data. If no rule fires with strength ≥ 0.05, the default rule R00 returns a neutral score of 50 and the result is flagged as low confidence instead of being presented as fact."),
  img("fig_dataflow.png", 590),
  Cap("Figure 2. Sequence of one check-in (inputs 42 h, 6.5 h, 5 deadlines, stress 7)"),
  H2("2.4 Interface design"),
  P("The Streamlit page (Figure 3) has four sliders whose limits match FR1, so most invalid values cannot be entered at all; the validator still protects the CLI and future API use. Results appear in a fixed order: **score and level → why (membership table, fired rules with rationale, aggregated output plot) → advice → disclaimer**. Colour is never the only signal: the level is also written as text. The command-line interface prints the same explanation for testing and for the demo backup."),
  img("fig_ui_poc_top.png", 400),
  Cap("Figure 3. PoC Streamlit interface (top of page; the full page continues with membership table, fired rules, output plot and advice)"),
  H2("2.5 Deployment plan"),
  P("PaceMind is deployed as a local Python application: clone the repository, install requirements.txt (scikit-fuzzy 0.5.0, NumPy, PyYAML, Matplotlib, Streamlit, pytest) and run **streamlit run src/app.py**. No server, account or internet connection is needed after installation, which removes data-transfer risk and makes the live demo independent of network access. The Phase 3 release will be tagged (v1.0) on GitHub with setup instructions, sample inputs and a recorded backup demo."),
);

// 3.0
add(H1("3.0 Design of the Cognitive Method"),
  H2("3.1 Linguistic variables and membership functions"),
  P("Each input has three overlapping linguistic terms built from triangular and trapezoidal membership functions (Figure 4). Breakpoints are anchored to published guidance rather than chosen freely: MQA (2017) defines one credit as 40 notional learning hours, so an 18-credit semester of about 16 weeks is roughly 45 hours per week, which is where **heavy** study starts to dominate; the National Sleep Foundation recommends 7–9 hours for young adults (Hirshkowitz et al., 2015), which is the core of **adequate** sleep. The stress scale follows the idea of perceived stress (Cohen et al., 1983) without reproducing questionnaire items."),
  table([
    ["Variable (range)", "Term 1", "Term 2", "Term 3", "Anchor"],
    ["Study hours/week (0–80)", "light: trap(0,0,15,25)", "moderate: tri(20,32,45)", "heavy: trap(38,50,80,80)", "MQA 40 h/credit"],
    ["Sleep h/night (0–12)", "insufficient: trap(0,0,5.5,7)", "adequate: trap(6,7,9,10)", "excessive: trap(9,10.5,12,12)", "NSF 7–9 h"],
    ["Deadlines/14 days (0–10)", "few: trap(0,0,1,3)", "several: tri(1,3.5,6)", "many: trap(4.5,7,10,10)", "team judgement"],
    ["Stress (0–10)", "low: trap(0,0,2,4)", "medium: tri(3,5,7)", "high: trap(6,8,10,10)", "PSS concept"],
    ["Output risk (0–100)", "low: trap(0,0,20,40)", "moderate: tri(25,50,75)", "high: trap(60,80,100,100)", "bands 35 / 65"],
  ], [1900, 1900, 1800, 1950, 1476], { zebra: true, size: 18 }),
  img("fig_membership_functions.png", 560),
  Cap("Figure 4. Membership functions and a sleep sweep comparing PaceMind with the crisp baseline"),
  H2("3.2 Rule base"),
  P("Four inputs with three terms each give 3⁴ = 81 possible full combinations. Instead of writing all 81, the rule base uses **26 partial rules** (two or three antecedents each) grouped by consequent: 6 High rules capture two strong strain signals together (e.g. heavy study AND insufficient sleep), 12 Moderate rules capture one strong or several mild signals, and 8 Low rules describe balanced weeks. Each rule records its source and rationale; Appendix A lists all rules. A default rule R00 handles uncovered regions. Coverage was checked by firing the engine on 2,000 random inputs: R00 was needed in 4.3% of cases, which identifies the remaining gaps to close in Phase 3."),
  H2("3.3 Inference process and worked example"),
  P("PaceMind uses the Mamdani method from Chapter 2: **fuzzification** → rule evaluation with **AND = min** → **implication by clipping** (min) → **aggregation by max** → **centroid defuzzification**. For a student who studies 42 h, sleeps 6.5 h, has 5 deadlines and rates stress 7:"),
  N("**Fuzzify:** study moderate 0.23 / heavy 0.33; sleep insufficient 0.33 / adequate 0.50; deadlines several 0.40 / many 0.20; stress high 0.50."),
  N("**Fire rules:** R23 (stress high AND sleep adequate → moderate) = min(0.50, 0.50) = 0.50; R01, R03, R05 (→ high) = 0.33; R07, R16 (→ moderate) = 0.23; R02, R04, R06 (→ high) = 0.20."),
  N("**Clip and aggregate:** the moderate output set is clipped at 0.50 and the high set at 0.33; the two clipped shapes are combined with max."),
  N("**Defuzzify:** the centroid of the aggregated shape is **62.1 → Moderate**, close to the High boundary. The UI lists R23 as the strongest rule and shows the advice A02 (sleep), A03 (deadlines), A05 (stress) and A07 (what-if)."),
  H2("3.4 Knowledge representation for recommendations"),
  P("Each check-in is stored in a **frame** (CheckInFrame) whose slots are the four inputs, the membership degrees, the score and level, the fired rules, the advice and a timestamp. Advice is produced by **production rules** that test frame slots (e.g. A02: IF sleep < 7 THEN suggest a fixed sleep window). The rules are forward-chained, sorted by priority and use only approved wording; the engine checks at start-up that every rule refers to an existing slot and an allowed operator. Rules on raw inputs give advice that names a concrete cause, while rules on the risk level give an overall message."),
  H2("3.5 Design rationale"),
  table([
    ["Alternative", "Why not chosen as the core method"],
    ["Crisp IF-THEN thresholds", "Abrupt jumps at cut-offs (6.9 h vs 7.0 h sleep changes the label); used as the baseline instead."],
    ["Sugeno fuzzy inference", "Efficient, but rule outputs are numbers rather than linguistic sets, which are harder to explain to students."],
    ["Supervised ML (e.g. decision tree, MLP)", "No real labelled student data is available or permitted; a model trained on our own synthetic labels would only copy the labelling guide and would be less transparent."],
    ["Mamdani FIS + production rules (chosen)", "Handles imprecise, overlapping inputs; every step is human-readable; knowledge comes from published guidelines and can be audited."],
  ], [2700, 6326], { zebra: true }),
  gap(),
);

// 4.0
add(H1("4.0 Data and Knowledge Management Plan"),
  H2("4.1 Sources and provenance"),
  P("The knowledge base uses only published sources cited in the proposal: MQF notional learning hours (MQA, 2017), NSF sleep recommendations (Hirshkowitz et al., 2015), the concept of perceived stress (Cohen et al., 1983) and student burnout dimensions (Schaufeli et al., 2002). Each rule's **source** field points to one of these. No real student records are collected for development or testing."),
  H2("4.2 Synthetic profiles, labelling and split strategy"),
  P("Profiles are generated by **data/make_profiles.py** with fixed seeds, so they can be regenerated exactly. Labels are not produced by PaceMind or by the baseline but by a separate written **reference labelling guide**: an input is a mild signal above one level (study > 40 h, sleep < 7 h, deadlines ≥ 4, stress ≥ 6) and a severe signal above a stricter one (≥ 50 h, ≤ 6 h, ≥ 6, ≥ 8); two severe or three mild signals give High, at most one mild signal gives Low, otherwise Moderate."),
  table([
    ["Set", "Size", "Purpose", "Rule"],
    ["Development", "36 typical + 9 boundary", "Calibrate membership functions and rules; error analysis", "may be inspected and used for tuning"],
    ["Held-out test", "45 typical (seed 2027)", "Report final agreement against AC2/AC3", "evaluated once per KB version; never used for tuning"],
    ["Edge / invalid cases", "8 invalid + range sweeps", "Reliability tests (pytest)", "part of the automated test suite"],
  ], [1700, 2000, 3226, 2100], { zebra: true }),
  gap(),
  P("Because the reference labels are themselves a judgement, Wang Xinju (testing lead) will independently re-label both sets before Phase 3 without seeing system outputs; disagreements will be resolved by team discussion and reported."),
  H2("4.3 Preprocessing and privacy controls"),
  B("**Preprocessing:** type conversion to float, range checks, integer check for deadlines, rejection of NaN/infinite values; no scaling is needed because the membership functions work in natural units."),
  B("**Minimisation:** only four numbers are processed; no name, matric number, email or free text is requested."),
  B("**Storage and retention:** nothing is stored by default. Optional history (FR7) is a local SQLite file on the student's own machine, created only after opt-in, and can be deleted from the UI. No data leaves the device."),
  B("**Usability study data:** SUS responses are anonymous, collected with informed consent and only if permitted by course rules; raw forms are deleted after the scores are computed."),
);

// 5.0
add(H1("5.0 Evaluation Plan"),
  P("**Baseline.** A crisp-threshold tracker flags each input against one hard cut-off (study > 45 h, sleep < 7 h, deadlines ≥ 5, stress ≥ 7); 0–1 flags → Low, 2 → Moderate, 3–4 → High. It represents the rigid tools described in the problem statement."),
  P("**Metrics.** Agreement (accuracy) and macro-F1 over the three risk levels, the 3×3 confusion matrix (with special attention to Low↔High errors, which are the most harmful), maximum score jump in one-input sweeps (smoothness), level changes under ±10% scaling of all membership breakpoints (sensitivity), default-rule rate (coverage), response time and SUS score."),
  table([
    ["Test group", "Examples", "Expected behaviour"],
    ["Normal", "balanced week (10 h, 8 h, 1, 2); overloaded week (60 h, 5 h, 8, 9)", "Low < 35; High ≥ 65 with counselling advice"],
    ["Boundary", "sleep 6.95 vs 7.05; study 44.5 vs 45.5; 9 boundary profiles", "score changes smoothly (< 10 points); baseline label flips"],
    ["Edge", "all zeros; all maxima; sleep 12 h with stress 9", "valid score in 0–100; explanation shown"],
    ["Invalid", "-1 h; 13 h sleep; 11 or 1.5 deadlines; text; missing field; NaN", "readable error; no crash; nothing stored"],
    ["Explanation", "any valid input", "memberships, fired rules with source, disclaimer present"],
    ["Advice safety", "extreme inputs", "no medical, diet or medication wording"],
  ], [1500, 4126, 3400], { zebra: true }),
  gap(),
  P("**Responsible-AI checks.** (1) Transparency audit: every result shows its reasoning (AC5). (2) Wording review of all advice rules against the exclusion list. (3) Fairness: PaceMind uses no demographic inputs, so group-based fairness testing is not applicable; instead we test consistency – identical inputs must give identical results – and review whether anchors (e.g. 45 h/week) disadvantage part-time or working students, documenting this as a limitation. (4) Misuse: confirm the disclaimer and the absence of any automatic sharing or ranking."),
  P("**Failure analysis.** Every disagreement on the held-out set is listed with its inputs, score, top rule and reference label, then classified as rule gap, membership boundary, conflicting rules or questionable label. Fixes are made only on the development set and the held-out set is re-run once."),
);

// 6.0
add(H1("6.0 Proof of Concept and Preliminary Results"),
  P("The PoC in the repository already runs end to end: validator, Mamdani engine with scikit-fuzzy membership functions, YAML rule base, frame, advice engine, CLI, Streamlit page, crisp baseline, evaluation script and 22 pytest tests (all passing). Results for knowledge base v0.2:"),
  table([
    ["Measure", "PaceMind", "Crisp baseline"],
    ["Development set agreement / macro-F1 (45)", `${pct(dev.fuzzy.agreement)} / ${dev.fuzzy.macro_f1}`, `${pct(dev.crisp.agreement)} / ${dev.crisp.macro_f1}`],
    ["Held-out set agreement / macro-F1 (45)", `${pct(ho.fuzzy.agreement)} / ${ho.fuzzy.macro_f1}`, `${pct(ho.crisp.agreement)} / ${ho.crisp.macro_f1}`],
    ["Low↔High confusions on held-out set", "0", "1"],
    ["Boundary profiles correct (9)", pct(dev.boundary_agreement.fuzzy), pct(dev.boundary_agreement.crisp)],
    ["Largest score jump in sleep sweep 4→9 h", R.smoothness_sleep_sweep.fuzzy_max_jump.toFixed(1) + " points", "25 points (step)"],
    ["Level changes with breakpoints scaled ×0.9 / ×1.1", `${R.sensitivity["scale_0.9"].level_changes_vs_base} / ${R.sensitivity["scale_1.1"].level_changes_vs_base} of 45`, "–"],
  ], [4626, 2200, 2200], { zebra: true }),
  gap(),
  P("**Interpretation.** PaceMind beats the baseline by about 24 percentage points and never confuses Low with High, but it is still **below the 80% target**. The first rule base (v0.1, 22 rules) reached only 66.7% on the development set; error analysis showed that R07 escalated high stress alone to High, and that medium stress with several deadlines but healthy sleep had no Low rule. Narrowing R07 and R13 and adding R23–R26 raised development agreement to 73.3%. The baseline's main weakness is the opposite: it labels 12 of 15 Moderate held-out profiles as Low because each single signal stays just under its cut-off."),
  P("**Remaining errors (held-out, 10 profiles)** are all one level apart. Two patterns dominate: (a) very heavy study alone (e.g. 66.7 h with good sleep) is scored Low because no rule treats heavy study as a risk without another signal; (b) many deadlines are outweighed by Low rules such as R21 that ignore deadlines. The sensitivity test also shows that ±10% changes to the breakpoints move 11–13 profiles across a band, so boundaries must be justified carefully. **Phase 3 actions:** add single-signal Moderate rules for heavy study and many deadlines, add a deadlines condition to R20/R21, tune the band cut-offs on the development set only, and re-label both sets independently (Section 4.2)."),
);

// 7.0
add(H1("7.0 Security, Ethics, Trustworthiness and Traceability"),
  table([
    ["Area", "Design control", "Evidence"],
    ["Purpose & accountability", "Intended for self-reflection only; no diagnosis, grading or ranking. The team is accountable for the knowledge base; the student decides what to do.", "Scope (proposal 2.2); disclaimer on every result"],
    ["Data governance", "Four numbers only; local processing; opt-in history; synthetic test data; cited, permitted sources.", "Section 4; rule source fields"],
    ["Fairness", "No demographic inputs; consistency testing; anchors reviewed for part-time/working students.", "Section 5 checks"],
    ["Transparency", "Memberships, fired rules with rationale, aggregated output plot, low-confidence flag.", "Figure 3; AC5"],
    ["Human oversight", "Advice only; High risk suggests contacting counselling, never automatic escalation or sharing.", "Advice rule A01"],
    ["Security & privacy", "No network calls, accounts or secrets; strict input validation; YAML loaded with safe_load; advice engine uses a fixed operator whitelist (no eval).", "validation.py; advisor.py"],
    ["Reliability", "Default rule for uncovered inputs; tests for normal, boundary, edge and invalid cases; 2,000-input robustness run.", "tests/; AC1, AC6"],
    ["Resources", "Runs on a laptop in about 1.3 ms per check-in; no GPU or cloud service.", "AC7"],
    ["Traceability", "Requirement → acceptance criterion → test; rule ID → source → rationale; all changes through GitHub issues and pull requests.", "Sections 1–3; repository history"],
  ], [1800, 4800, 2426], { zebra: true, size: 18 }),
  gap(),
  H2("7.1 Plan to Phase 3"),
  table([
    ["Dates", "Work", "Lead"],
    ["22–28 Dec", "Close rule gaps (Section 6); independent re-labelling of both profile sets", "Zeng, Wang"],
    ["29 Dec – 8 Jan", "What-if comparison view, opt-in history with delete, UI polish, input help text", "Farah, Fatima"],
    ["4–14 Jan", "Held-out evaluation, sensitivity report, SUS pilot (≥ 5 peers), failure analysis", "Wang"],
    ["15–20 Jan", "Final report, tagged release v1.0, backup demo video, rehearsal (all four members speak)", "Fatima (all)"],
  ], [1700, 5626, 1700], { zebra: true }),
  gap(),
);

// References
add(H1("References"),
  ...[
    "Brooke, J. (1996). SUS: A \"quick and dirty\" usability scale. In P. W. Jordan, B. Thomas, B. A. Weerdmeester, & I. L. McClelland (Eds.), Usability evaluation in industry (pp. 189–194). Taylor & Francis.",
    "Cohen, S., Kamarck, T., & Mermelstein, R. (1983). A global measure of perceived stress. Journal of Health and Social Behavior, 24(4), 385–396.",
    "Hirshkowitz, M., Whiton, K., Albert, S. M., Alessi, C., Bruni, O., DonCarlos, L., … Adams Hillard, P. J. (2015). National Sleep Foundation's sleep time duration recommendations: Methodology and results summary. Sleep Health, 1(1), 40–43.",
    "Malaysian Qualifications Agency. (2017). Malaysian Qualifications Framework (MQF) (2nd ed.). Malaysian Qualifications Agency.",
    "Mamdani, E. H., & Assilian, S. (1975). An experiment in linguistic synthesis with a fuzzy logic controller. International Journal of Man-Machine Studies, 7(1), 1–13.",
    "Ministry of Science, Technology and Innovation Malaysia. (2024). National guidelines on artificial intelligence governance and ethics (AIGE).",
    "Schaufeli, W. B., Martínez, I. M., Pinto, A. M., Salanova, M., & Bakker, A. B. (2002). Burnout and engagement in university students: A cross-national study. Journal of Cross-Cultural Psychology, 33(5), 464–481.",
    "scikit-fuzzy developers. (n.d.). scikit-fuzzy documentation. https://scikit-fuzzy.readthedocs.io",
  ].map((t) => new Paragraph({ children: [new TextRun({ text: t, size: 20 })], indent: { left: 400, hanging: 400 }, spacing: { after: 80 } })),
);

// Appendix A rule table
const yaml = fs.readFileSync("/mnt/user-data/outputs/pacemind/rules/fuzzy_rules.yaml", "utf8");
const ruleRows = [["ID", "IF", "THEN risk", "Source"]];
const re = /- id: (R\d+)\n\s+if: \{([^}]*)\}\n\s+then: (\w+)\n\s+source: (.*)/g;
let m;
while ((m = re.exec(yaml))) {
  const cond = m[2].split(",").map((s) => s.trim().replace(": ", " is ")).join(" AND ");
  ruleRows.push([m[1], cond, m[3], m[4]]);
}
ruleRows.push(["R00", "no rule fires with strength ≥ 0.05", "score 50, low confidence", "default rule"]);
add(new Paragraph({ children: [new PageBreak()] }),
  H1("Appendix A: Fuzzy Rule Base (KB v0.2)"),
  table(ruleRows, [650, 4500, 1500, 2376], { zebra: true, size: 17 }),
  gap(),
  H1("Appendix B: Generative AI Use Statement"),
  table([
    ["Tool", "Purpose and material affected", "Verification performed", "Responsible member"],
    ["Claude (Anthropic)", "Drafted the text of this design report, the PoC source code, tests, synthetic-profile generator and figures, based on the team's Phase 1 proposal and the project instruction.", "All 22 tests and the evaluation script were run; numbers in Sections 1 and 6 are copied from the generated results files; the team reviewed and edited every section before submission.", "Zeng Yuxi"],
    ["Google Gemini", "Phase 1 document structure and grammar refinement (carried over from the proposal).", "Cross-checked against the SCSE3103 rubric.", "Fatima Yousra"],
  ], [1500, 3200, 2926, 1400], { size: 18 }),
);

const doc = new Document({
  creator: "SCSE3103 Group 02", title: "PaceMind – Phase 2 Project Design",
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: "2E5597" }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 280 } } } }] },
    { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 320 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ text: "SCSE3103 · Group 02 · PaceMind Phase 2 Design · page ", size: 18, color: "666666" }),
      new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "666666" })] })] }) },
    children,
  }],
});
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(process.argv[2], b); console.log("written"); });

export type CompletedBenchmarkRound = {
  readonly status: "complete"
  readonly round: number
  readonly label: string
  readonly labels: number
  readonly products: number
  readonly labelSource: string
  readonly crossValidation: {
    readonly veraMae: number; readonly veraStd: number; readonly starsMae: number; readonly starsStd: number
    readonly foldsWon: string; readonly wilcoxon: string
  }
  readonly heldOut: { readonly veraMae: number; readonly starsMae: number }
  readonly coverage: { readonly value: number; readonly reviews: number }
  readonly agreement: { readonly selfKappa: number; readonly referenceLlmKappa: number }
  readonly latency: { readonly kind: "Median" | "Mean"; readonly valueSeconds: number; readonly maxSeconds: number; readonly scope: string }
}

export type BenchmarkRound = CompletedBenchmarkRound

export type AgentEvaluationRow = {
  readonly agent: string
  readonly modelType: string
  readonly status: "measured" | "unmeasured"
  readonly primaryMetrics: string
  readonly secondaryMetrics: string
  readonly evaluationSplit: string
}

export type AspectMetricRow = {
  readonly aspect: string
  readonly support: number
  readonly detectionF1: number
  readonly sentimentAccuracy: number
  readonly sentimentN: number
}

// Round 1 values come from the completed Round 1 evaluation report.
export const roundOne: CompletedBenchmarkRound = {
  status: "complete",
  round: 1,
  label: "Round 1 · 1,059 labels",
  labels: 1_059,
  products: 878,
  labelSource: "Consensus of two LLM labelers",
  crossValidation: {
    veraMae: 0.307,
    veraStd: 0.015,
    starsMae: 0.465,
    starsStd: 0.022,
    foldsWon: "15/15",
    wilcoxon: "3.1e-5",
  },
  heldOut: { veraMae: 0.315, starsMae: 0.501 },
  coverage: { value: 93.5, reviews: 214 },
  agreement: { selfKappa: 0.979, referenceLlmKappa: 0.95 },
  latency: { kind: "Median", valueSeconds: 1.5, maxSeconds: 6.7, scope: "10 reviews" },
}

// Round 2 values come directly from reports/evaluation_report.json, reports/diagnostics.json,
// reports/calibration.json, reports/aspect_detector.json, and reports/domain_model.json.
export const roundTwo: CompletedBenchmarkRound = {
  status: "complete",
  round: 2,
  label: "Round 2 · 4,000 labels",
  labels: 4_000,
  products: 2_705,
  labelSource: "Groq gpt-oss-120b primary + Claude Opus 5 LLM reference",
  crossValidation: {
    veraMae: 0.263,
    veraStd: 0.007,
    starsMae: 0.460,
    starsStd: 0.015,
    foldsWon: "15/15",
    wilcoxon: "3.05e-5",
  },
  heldOut: { veraMae: 0.252, starsMae: 0.496 },
  coverage: { value: 92.6, reviews: 802 },
  agreement: { selfKappa: 0.979, referenceLlmKappa: 0.95 },
  latency: { kind: "Mean", valueSeconds: 0.59, maxSeconds: 1.18, scope: "G3 CPU check" },
}

export const benchmarkRounds = [roundOne, roundTwo] as const satisfies readonly BenchmarkRound[]

// Per-agent evaluation metrics backed by reports/*.json and data/models/*.json.
// Deterministic/rule-based agents intentionally state that no supervised dataset metric exists.
export const agentEvaluations: readonly AgentEvaluationRow[] = [
  {
    agent: "Preprocessor",
    modelType: "Deterministic cleaner + langdetect + anchor TF-IDF gate",
    status: "unmeasured",
    primaryMetrics: "No standalone test metric",
    secondaryMetrics: "Rule-based HTML/URL stripping, ISO language check, 0.25 cosine domain threshold",
    evaluationSplit: "Deterministic stage",
  },
  {
    agent: "Experience Extractor",
    modelType: "Fine-tuned DeBERTa-v3-base regression (ONNX FP32)",
    status: "measured",
    primaryMetrics: "Test MAE 0.279 · RMSE 0.409 · R² 0.901",
    secondaryMetrics: "83.7% within ±0.5★ · 97.5% within ±1.0★ · 5-fold OOF MAE 0.2852 · ONNX diff 2.86e-6",
    evaluationSplit: "Held-out test (n = 802) & 5-fold OOF (n = 4,000)",
  },
  {
    agent: "Aspect Sentiment (ABSA)",
    modelType: "AspectDetector (LogReg) + DeBERTa-v3 ABSA v1.1 (ONNX FP32)",
    status: "measured",
    primaryMetrics: "Detection Macro F1 0.8028 · Sentiment Acc 79.9% weighted (79.4% macro)",
    secondaryMetrics: "All 10 aspects F1 ≥ 0.714 (vs. 0.7758 keywords) · Per-aspect sentiment 71.2%–83.1% · ONNX diff 1.42e-5",
    evaluationSplit: "Held-out test (n = 802 reviews, 2,218 mentions)",
  },
  {
    agent: "Sarcasm Detector",
    modelType: "Rule/lexicon + negation-aware contradiction detector",
    status: "unmeasured",
    primaryMetrics: "No standalone dataset metric",
    secondaryMetrics: "Overt irony + un-negated defect heuristics; overrides score & aspect polarity when triggered",
    evaluationSplit: "Unit & integration test cases only",
  },
  {
    agent: "Consistency Scorer",
    modelType: "Formulaic star-vs-text divergence scorer",
    status: "unmeasured",
    primaryMetrics: "No standalone test metric",
    secondaryMetrics: "Exact formula: 1 − |star − experience| / 4; squared trust weight feeds aggregation",
    evaluationSplit: "Deterministic formula",
  },
  {
    agent: "Quality Assessor",
    modelType: "Weighted metadata trust heuristic (0.35 help / 0.25 fresh / 0.25 len / 0.15 verified)",
    status: "unmeasured",
    primaryMetrics: "No standalone test metric",
    secondaryMetrics: "Includes missing-metadata training-mean imputation contract",
    evaluationSplit: "Deterministic heuristic",
  },
  {
    agent: "Domain Rating",
    modelType: "TF-IDF (50k vocab) + Ridge Regression",
    status: "measured",
    primaryMetrics: "Validation R² 0.7043 · MAE vs. stars 0.6084",
    secondaryMetrics: "Train R² 0.7232 (held-out ASIN split excluding labeled products)",
    evaluationSplit: "Unlabeled validation corpus (n = 24,460; train n = 575,540)",
  },
  {
    agent: "Fusion Ensemble",
    modelType: "Bootstrap XGBoost Regressor (40 features)",
    status: "measured",
    primaryMetrics: "15-fold CV MAE 0.2628 ± 0.0071 · Test MAE 0.252 · RMSE 0.357 · R² 0.924",
    secondaryMetrics: "88.2% within ±0.5★ · 98.5% within ±1.0★ · Won 15/15 CV folds vs. stars (p = 3.05e-5)",
    evaluationSplit: "15-fold CV (n = 4,000) & held-out test (n = 802)",
  },
  {
    agent: "Calibration & Ranking",
    modelType: "Normalized Split-Conformal + Empirical Bayes Shrinkage",
    status: "measured",
    primaryMetrics: "Test Coverage 92.6% (width 1.086) · Rank Spearman ρ 0.8791",
    secondaryMetrics: "Calibration coverage 90.2% (n = 776, q_hat = 5.293) · Mean EB rank shift 45.58 across 426 products",
    evaluationSplit: "Cal (n = 776), Test (n = 802), Products (426)",
  },
]

export const aspectEvaluations: readonly AspectMetricRow[] = [
  { aspect: "Sound quality", support: 553, detectionF1: 0.9107, sentimentAccuracy: 81.2, sentimentN: 505 },
  { aspect: "Value", support: 410, detectionF1: 0.8193, sentimentAccuracy: 82.4, sentimentN: 340 },
  { aspect: "Build quality", support: 315, detectionF1: 0.7141, sentimentAccuracy: 77.9, sentimentN: 226 },
  { aspect: "Comfort", support: 298, detectionF1: 0.7806, sentimentAccuracy: 80.6, sentimentN: 258 },
  { aspect: "Fit", support: 284, detectionF1: 0.7980, sentimentAccuracy: 78.3, sentimentN: 235 },
  { aspect: "Connectivity", support: 222, detectionF1: 0.7237, sentimentAccuracy: 78.5, sentimentN: 186 },
  { aspect: "Battery life", support: 164, detectionF1: 0.8500, sentimentAccuracy: 83.1, sentimentN: 136 },
  { aspect: "Noise cancellation", support: 158, detectionF1: 0.8554, sentimentAccuracy: 71.2, sentimentN: 139 },
  { aspect: "Bass", support: 133, detectionF1: 0.8346, sentimentAccuracy: 82.9, sentimentN: 111 },
  { aspect: "Microphone", support: 105, detectionF1: 0.7421, sentimentAccuracy: 78.0, sentimentN: 82 },
]

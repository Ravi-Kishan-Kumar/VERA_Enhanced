"""Agent 4 — Sarcasm & Rhetorical Irony Detector (Improvements §7.3).

Identifies deceptive praise where positive lexical phrases (e.g., 'masterpiece',
'worth the money', 'worth every penny', 'oh great', 'just what I needed', 'love how/the',
'can't wait to buy another') are contradicted by explicit product failure reports
('went silent', 'underwater', 'squeezes like a vice', 'cutting out', 'disconnect',
'dies', 'crashes', 'stopped working', 'disappointed twice').

When sarcasm is detected, it prevents the model from being misled by literal positive words,
calibrates aspect sentiment to reflect the true defects reported, and applies a calibrated
downgrade penalty to reflect true user dissatisfaction.
"""

from __future__ import annotations

import re
from typing import Any, Final


class SarcasmDetector:
    """Agent 4: Detect rhetorical irony and prevent positive score hijacking."""

    # Strong irony/hyperbole cues that are rarely sincere in defect-filled reviews.
    OVERT_IRONY_MARKERS: Final[tuple[re.Pattern[str], ...]] = (
        re.compile(r"\b(?:wow,?\s+)?what\s+a\s+(?:masterpiece|gem|treat|joke|disaster)\b", re.IGNORECASE),
        re.compile(r"\bmasterpiece\b", re.IGNORECASE),
        re.compile(r"\bwork\s+of\s+art\b", re.IGNORECASE),
        re.compile(r"\boh\s+great\b", re.IGNORECASE),
        re.compile(r"\bjust\s+what\s+i\s+needed\b", re.IGNORECASE),
        re.compile(r"\bthanks\s+for\s+nothing\b", re.IGNORECASE),
        re.compile(r"\b(?:especially|really|just)\s+love\s+(?:how|when|that|the)\b", re.IGNORECASE),
        re.compile(r"\blove\s+(?:how|when)\b", re.IGNORECASE),
        re.compile(r"\bwhat\s+a\s+joke\b", re.IGNORECASE),
        re.compile(r"\bwhat\s+a\s+treat\b", re.IGNORECASE),
        re.compile(r"\btruly\s+a\s+premium\b", re.IGNORECASE),
        re.compile(r"\bcan[\'’]?t\s+wait\s+to\s+(?:buy\s+(?:a\s+second|another)|replace|be\s+disappointed|throw|return)\b", re.IGNORECASE),
        re.compile(r"\bdisappointed\s+(?:twice|again)\b", re.IGNORECASE),
        re.compile(r"\ba\s+joy\s+to\s+use\b", re.IGNORECASE),
        re.compile(r"\babsolute\s+perfection\b", re.IGNORECASE),
        re.compile(r"\bwhat\s+more\s+could\s+you\s+ask\s+for\b", re.IGNORECASE),
    )

    # Common praise expressions that only signal sarcasm when paired with
    # overt irony or multiple genuine defect reports.
    PRAISE_MARKERS: Final[tuple[re.Pattern[str], ...]] = (
        re.compile(r"\bso\s+glad\b", re.IGNORECASE),
        re.compile(r"\b(?:absolutely\s+)?worth\s+(?:every\s+penny|the\s+money|it)\b", re.IGNORECASE),
        re.compile(r"\bbest\s+purchase\s+ever\b", re.IGNORECASE),
    )

    SARCASTIC_MARKERS: Final[tuple[re.Pattern[str], ...]] = OVERT_IRONY_MARKERS + PRAISE_MARKERS

    DEFECT_MARKERS: Final[tuple[re.Pattern[str], ...]] = (
        re.compile(r"\bwent\s+silent\b", re.IGNORECASE),
        re.compile(r"\bno\s+sound\b", re.IGNORECASE),
        re.compile(r"\b(?:completely|dead|went|goes)\s+silent\b", re.IGNORECASE),
        re.compile(r"\bunderwater\b", re.IGNORECASE),
        re.compile(r"\bmuffled\b", re.IGNORECASE),
        re.compile(r"\bdistort(?:ed|ion)?\b", re.IGNORECASE),
        re.compile(r"\bsqueez(?:es|ed|ing)?\b", re.IGNORECASE),
        re.compile(r"\blike\s+a\s+vice\b", re.IGNORECASE),
        re.compile(r"\bclamp(?:ing)?\b", re.IGNORECASE),
        re.compile(r"\bhurts?\b", re.IGNORECASE),
        re.compile(r"\bpainful\b", re.IGNORECASE),
        re.compile(r"\bcut(?:s|ting)?\s+out\b", re.IGNORECASE),
        re.compile(r"\bdisconnect(?:s|ed|ing)?\b", re.IGNORECASE),
        re.compile(r"\bdie(?:s|d|ing)?\b", re.IGNORECASE),
        re.compile(r"\bcrash(?:es|ed|ing)?\b", re.IGNORECASE),
        re.compile(r"\bstopped\s+working\b", re.IGNORECASE),
        re.compile(r"\bquit\s+working\b", re.IGNORECASE),
        re.compile(r"\bbroke(?:n)?\b", re.IGNORECASE),
        re.compile(r"\bgarbage\b", re.IGNORECASE),
        re.compile(r"\btrash\b", re.IGNORECASE),
        re.compile(r"\bjunk\b", re.IGNORECASE),
        re.compile(r"\bdefective?\b", re.IGNORECASE),
        re.compile(r"\bdropping\s+connection\b", re.IGNORECASE),
        re.compile(r"\bunusable\b", re.IGNORECASE),
        re.compile(r"\bwaste\s+of\s+money\b", re.IGNORECASE),
        re.compile(r"\b(?:had\s+to\s+return|returning\s+(?:this|these|it|them)|returned\s+(?:this|these|it|them))\b", re.IGNORECASE),
        re.compile(r"\bdisappoint(?:ed|ing|ment)\b", re.IGNORECASE),
        re.compile(r"\bterrible\b", re.IGNORECASE),
        re.compile(r"\bhorrible\b", re.IGNORECASE),
        re.compile(r"\bawful\b", re.IGNORECASE),
        re.compile(r"\buseless\b", re.IGNORECASE),
    )

    # Defect-only indicators per aspect (never bare positive/neutral nouns like
    # "battery", "bluetooth", "mic", "worth", or "money").
    ASPECT_DEFECT_MAP: Final[dict[str, tuple[re.Pattern[str], ...]]] = {
        "sound_quality": (
            re.compile(r"\b(?:left|right|one)?\s*(?:ear\s*cup|earbud|side)?\s*went\s+silent\b", re.IGNORECASE),
            re.compile(r"\bno\s+sound\b", re.IGNORECASE),
            re.compile(r"\b(?:completely|dead|went|goes)\s+silent\b", re.IGNORECASE),
            re.compile(r"\bstatic\b", re.IGNORECASE),
            re.compile(r"\bmuffled\b", re.IGNORECASE),
            re.compile(r"\bdistort(?:ed|ion)?\b", re.IGNORECASE),
            re.compile(r"\btinny\b", re.IGNORECASE),
            re.compile(r"\bmuddy\b", re.IGNORECASE),
        ),
        "comfort": (
            re.compile(r"\bsqueez(?:es|ed|ing)?\b", re.IGNORECASE),
            re.compile(r"\blike\s+a\s+vice\b", re.IGNORECASE),
            re.compile(r"\bclamp(?:ing)?\b", re.IGNORECASE),
            re.compile(r"\bhurts?\b", re.IGNORECASE),
            re.compile(r"\bpain(?:ful)?\b", re.IGNORECASE),
            re.compile(r"\bpressure\b", re.IGNORECASE),
            re.compile(r"\bsore\b", re.IGNORECASE),
            re.compile(r"\buncomfortable\b", re.IGNORECASE),
            re.compile(r"\bheavy\b", re.IGNORECASE),
        ),
        "fit": (
            re.compile(r"\bsqueez(?:es|ed|ing)?\b", re.IGNORECASE),
            re.compile(r"\blike\s+a\s+vice\b", re.IGNORECASE),
            re.compile(r"\bfall(?:s|ing)?\s+out\b", re.IGNORECASE),
            re.compile(r"\bloose\b", re.IGNORECASE),
            re.compile(r"\bwon[\'’]?t\s+stay\b", re.IGNORECASE),
        ),
        "connectivity": (
            re.compile(r"\bcut(?:s|ting)?\s+out\b", re.IGNORECASE),
            re.compile(r"\bdisconnect(?:s|ed|ing)?\b", re.IGNORECASE),
            re.compile(r"\bdropping\s+connection\b", re.IGNORECASE),
            re.compile(r"\bhigh\s+latency\b", re.IGNORECASE),
            re.compile(r"\blag(?:gy|s|ging)?\b", re.IGNORECASE),
            re.compile(r"\bstutter(?:s|ing)?\b", re.IGNORECASE),
        ),
        "microphone": (
            re.compile(r"\bunderwater\b", re.IGNORECASE),
            re.compile(r"\bcan[\'’]?t\s+hear\s+me\b", re.IGNORECASE),
            re.compile(r"\bmuffled\b", re.IGNORECASE),
            re.compile(r"\becho(?:ing)?\b", re.IGNORECASE),
            re.compile(r"\b(?:bad|poor|terrible|broken|useless)\s+mic(?:rophone)?\b", re.IGNORECASE),
        ),
        "battery_life": (
            re.compile(r"\bdie(?:s|d|ing)?\b", re.IGNORECASE),
            re.compile(r"\bdrain(?:s|ed|ing)?\b", re.IGNORECASE),
            re.compile(r"\bwon[\'’]?t\s+charge\b", re.IGNORECASE),
            re.compile(r"\b(?:bad|poor|terrible|weak|dead)\s+battery\b", re.IGNORECASE),
        ),
        "build_quality": (
            re.compile(r"\bbroke(?:n)?\b", re.IGNORECASE),
            re.compile(r"\bcrack(?:ed)?\b", re.IGNORECASE),
            re.compile(r"\bfell\s+apart\b", re.IGNORECASE),
            re.compile(r"\bflimsy\b", re.IGNORECASE),
            re.compile(r"\bdefective?\b", re.IGNORECASE),
        ),
        "value": (
            re.compile(r"\bdisappoint(?:ed|ing|ment)\b", re.IGNORECASE),
            re.compile(r"\bwaste\s+of\s+money\b", re.IGNORECASE),
            re.compile(r"\boverpriced\b", re.IGNORECASE),
            re.compile(r"\brip[-\s]?off\b", re.IGNORECASE),
        ),
    }

    _CLAUSE_BREAK: Final[re.Pattern[str]] = re.compile(r"[.!?;,\n\r]")
    _NEGATION_PREFIX: Final[re.Pattern[str]] = re.compile(
        r"(?:^|[\s(\"'/])(?:not|no|never|neither|nor|zero|without|hardly|barely|free\s+of|"
        r"doesn['’]?t|does\s+not|don['’]?t|do\s+not|didn['’]?t|did\s+not|"
        r"isn['’]?t|is\s+not|aren['’]?t|are\s+not|wasn['’]?t|was\s+not|"
        r"weren['’]?t|were\s+not|won['’]?t|will\s+not|wouldn['’]?t|can['’]?t|cannot|couldn['’]?t)"
        r"(?:\s+(?:a|an|any|at\s+all|really|very|even|that|so|too|much|single))*\s*$",
        re.IGNORECASE,
    )
    _NEGATION_SUFFIX: Final[re.Pattern[str]] = re.compile(r"^\s*[-\s]?free\b", re.IGNORECASE)

    @classmethod
    def _matches_unnegated(cls, pattern: re.Pattern[str], text: str) -> bool:
        """Return True only if at least one occurrence of pattern is not negated."""
        for match in pattern.finditer(text):
            clause_start = 0
            window_start = max(0, match.start() - 50)
            window = text[window_start : match.start()]
            breaks = list(cls._CLAUSE_BREAK.finditer(window))
            if breaks:
                clause_start = breaks[-1].end()
            prefix = window[clause_start:]
            suffix = text[match.end() : match.end() + 12]
            if cls._NEGATION_PREFIX.search(prefix) or cls._NEGATION_SUFFIX.match(suffix):
                continue
            return True
        return False

    @staticmethod
    def _format_pattern(pattern: re.Pattern[str]) -> str:
        return (
            pattern.pattern.replace(r"\b", "")
            .replace(r"\s+", " ")
            .replace("(?:", "")
            .replace(")?", "")
            .replace("(", "")
            .replace(")", "")
            .replace("wow,?\\s+", "")
        )

    def process(self, text: str, star_rating: float | None = None) -> dict[str, Any]:
        """Detect sarcasm in review text, flag defect categories, and assess downgrade penalty."""
        overt_matches = [
            self._format_pattern(p)
            for p in self.OVERT_IRONY_MARKERS
            if p.search(text)
        ]
        praise_matches = [
            self._format_pattern(p)
            for p in self.PRAISE_MARKERS
            if p.search(text)
        ]
        sarcasm_matches = overt_matches + praise_matches

        defect_matches = [
            self._format_pattern(p)
            for p in self.DEFECT_MARKERS
            if self._matches_unnegated(p, text)
        ]

        n_overt = len(overt_matches)
        n_sarcastic = len(sarcasm_matches)
        n_defects = len(defect_matches)

        # Check aspect-specific defect indicators (only un-negated actual defects)
        affected_aspects: list[str] = []
        for aspect, patterns in self.ASPECT_DEFECT_MAP.items():
            if any(self._matches_unnegated(p, text) for p in patterns):
                affected_aspects.append(aspect)

        # Sarcasm requires at least one real, un-negated defect contradiction:
        # 1. Overt irony cue + >= 1 defect, OR multiple sarcasm cues + >= 1 defect, OR >= 1 cue + >= 2 defects
        # 2. Or high star rating (>= 4.0) contradicted by multiple severe defect reports
        is_sarcastic = False
        confidence = 0.0

        if n_sarcastic >= 1 and n_defects >= 1 and (n_overt >= 1 or n_sarcastic >= 2 or n_defects >= 2):
            is_sarcastic = True
            confidence = min(0.98, 0.75 + 0.06 * (n_sarcastic + n_defects))
        elif star_rating is not None and star_rating >= 4.0 and n_defects >= 2:
            is_sarcastic = True
            confidence = 0.86

        # If sarcastic, the true experience score is deeply negative (1.25 - 1.45)
        calibrated_score = 1.25 if (is_sarcastic and n_defects >= 2) else (1.45 if is_sarcastic else None)

        return {
            "has_irony_or_sarcasm": is_sarcastic,
            "confidence": round(confidence, 3),
            "sarcastic_markers": sarcasm_matches[:5],
            "defect_mentions": defect_matches[:5],
            "affected_aspects": affected_aspects,
            "calibrated_score": calibrated_score,
            "explanation": (
                f"Sarcasm detected ({round(confidence * 100)}% conf): {n_sarcastic} rhetorical praise marker(s) "
                f"contradicted by {n_defects} defect report(s)."
                if is_sarcastic
                else None
            ),
        }

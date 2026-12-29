"""Rule-based Smart Answer Evaluator using Python keyword and NLP heuristics.

NOTE: This module intentionally uses deterministic, transparent rules (no LLMs
or external APIs). It evaluates answers based on:
  1. Important keyword / concept coverage (50 pts)
  2. Relevance to the question being asked (20 pts)
  3. Answer length and explanation depth (15 pts)
  4. Structure, examples, and clarity cues (15 pts)
"""

import re
from typing import Iterable

STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "could",
    "should", "may", "might", "can", "of", "in", "on", "at", "to", "for",
    "from", "by", "with", "about", "as", "into", "like", "through", "after",
    "over", "between", "out", "against", "during", "without", "before",
    "under", "around", "among", "and", "or", "but", "if", "because", "while",
    "when", "where", "which", "who", "whom", "what", "why", "how", "this",
    "that", "these", "those", "it", "its", "they", "them", "their", "we",
    "our", "you", "your", "i", "me", "my", "also", "very", "just", "so",
    "than", "then", "there", "here", "all", "any", "some", "no", "not",
    "only", "own", "same", "such", "more", "most", "other", "tell", "explain",
    "describe", "define", "difference", "used", "using", "use", "give",
}

STRUCTURE_MARKERS = [
    "for example", "example", "such as", "first", "second", "third",
    "additionally", "moreover", "however", "whereas", "in contrast",
    "because", "therefore", "specifically", "advantage", "disadvantage",
    "time complexity", "space complexity", "result", "situation", "action",
    "impact", "learned", "improved", "finally", "summary", "in short",
]

# Very lightweight suffix stripping so "polymorphic" / "inherits" / "indexes" match base forms.
SUFFIXES = ("ingly", "edly", "ation", "ition", "ment", "ness", "ities", "ity", "ing", "ies", "ied", "ers", "es", "ed", "s")


def normalize_text(text: str) -> str:
    """Lowercase and collapse whitespace while keeping useful code tokens like ++ and #."""
    cleaned = text.lower()
    cleaned = re.sub(r"[^a-z0-9\+\#\-/\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def simple_stem(word: str) -> str:
    """Lightweight heuristic stemmer suitable for matching technical vocabulary."""
    if len(word) <= 3:
        return word
    for suffix in SUFFIXES:
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            if suffix == "ies":
                return word[:-3] + "y"
            if suffix == "ied":
                return word[:-3] + "y"
            return word[: -len(suffix)]
    return word


def tokenize(text: str, remove_stopwords: bool = True) -> list[str]:
    """Split normalized text into tokens, optionally removing stopwords."""
    raw = normalize_text(text).split()
    if not remove_stopwords:
        return raw
    return [tok for tok in raw if tok not in STOPWORDS and len(tok) > 1]


def phrase_matches(phrase: str, normalized_answer: str, answer_stems: set[str]) -> bool:
    """Return True if a concept keyword/phrase is reasonably covered in the answer."""
    norm_phrase = normalize_text(phrase)
    if not norm_phrase:
        return False

    # Direct word-boundary substring check for multi-word or exact terms
    pattern = r"(?<![a-z0-9])" + re.escape(norm_phrase) + r"(?![a-z0-9])"
    if re.search(pattern, normalized_answer):
        return True

    # For multi-word phrases, check if all content words match via stemming
    phrase_tokens = [t for t in norm_phrase.split() if t not in STOPWORDS]
    if phrase_tokens:
        matched_tokens = sum(1 for t in phrase_tokens if simple_stem(t) in answer_stems or t in normalized_answer)
        if len(phrase_tokens) == 1:
            return matched_tokens == 1
        return matched_tokens >= max(1, int(len(phrase_tokens) * 0.75 + 0.5))

    return False


def evaluate_answer(
    question_text: str,
    user_answer: str,
    expected_keywords: Iterable[str],
    expected_concepts: Iterable[str] | None = None,
    question_type: str = "technical",
) -> dict:
    """Evaluate a user's interview answer with deterministic rules and explainable feedback."""
    clean_answer = user_answer.strip()
    norm_answer = normalize_text(clean_answer)
    raw_words = clean_answer.split()
    word_count = len(raw_words)
    content_tokens = tokenize(clean_answer, remove_stopwords=True)
    answer_stems = {simple_stem(tok) for tok in content_tokens}

    keywords = [k.strip() for k in expected_keywords if k and k.strip()]
    concepts = [c.strip() for c in (expected_concepts or []) if c and c.strip()]

    # Deduplicate while preserving order
    unique_targets: list[str] = []
    seen_targets: set[str] = set()
    for item in keywords:
        key = normalize_text(item)
        if key and key not in seen_targets:
            seen_targets.add(key)
            unique_targets.append(item)

    covered: list[str] = []
    missing: list[str] = []
    for kw in unique_targets:
        if phrase_matches(kw, norm_answer, answer_stems):
            covered.append(kw)
        else:
            missing.append(kw)

    # 1. Keyword & concept coverage (50 points)
    if unique_targets:
        keyword_ratio = len(covered) / len(unique_targets)
    else:
        keyword_ratio = 0.7 if word_count >= 25 else 0.3

    # Bonus check against high-level concept labels if provided
    concept_covered = 0
    if concepts:
        for concept in concepts:
            if phrase_matches(concept, norm_answer, answer_stems):
                concept_covered += 1
        concept_ratio = concept_covered / len(concepts)
        coverage_ratio = (keyword_ratio * 0.75) + (concept_ratio * 0.25)
    else:
        coverage_ratio = keyword_ratio

    coverage_score = round(min(1.0, coverage_ratio) * 50)

    # 2. Question relevance (20 points)
    q_tokens = list(dict.fromkeys(tokenize(question_text, remove_stopwords=True)))
    if q_tokens:
        q_stems = [simple_stem(t) for t in q_tokens]
        q_hits = sum(1 for s in q_stems if s in answer_stems)
        # Boost if keyword coverage is already strong even if user paraphrased the question
        relevance_ratio = min(1.0, (q_hits / len(q_tokens)) * 0.75 + coverage_ratio * 0.5)
    else:
        relevance_ratio = 0.6 if word_count >= 15 else 0.2
    relevance_score = round(relevance_ratio * 20)

    # 3. Answer length & depth (15 points)
    ideal_min = 45 if question_type == "hr" else 30
    ideal_max = 220 if question_type == "hr" else 180
    if word_count == 0:
        length_score = 0
    elif word_count < 10:
        length_score = 2
    elif word_count < 20:
        length_score = 6
    elif word_count < ideal_min:
        length_score = 10
    elif word_count <= ideal_max:
        length_score = 15
    elif word_count <= ideal_max + 120:
        length_score = 13
    else:
        length_score = 10

    # 4. Structure & clarity (15 points)
    sentences = [s.strip() for s in re.split(r"[.!?]+", clean_answer) if s.strip()]
    marker_hits = sum(1 for m in STRUCTURE_MARKERS if m in norm_answer)
    has_bullets = bool(re.search(r"(^|\n)\s*[-*•\d]+[.)]?\s+", clean_answer))

    structure_score = 0
    if len(sentences) >= 2:
        structure_score += 5
    elif len(sentences) == 1 and word_count >= 12:
        structure_score += 2
    if len(sentences) >= 3 or has_bullets:
        structure_score += 4
    structure_score += min(6, marker_hits * 2)
    structure_score = min(15, structure_score)

    total_score = max(0, min(100, coverage_score + relevance_score + length_score + structure_score))

    if word_count < 6:
        total_score = min(total_score, 15)

    # Rating label
    if total_score >= 85:
        rating = "Excellent"
    elif total_score >= 70:
        rating = "Strong"
    elif total_score >= 50:
        rating = "Developing"
    else:
        rating = "Needs Work"

    # Build actionable suggestions
    suggestions: list[str] = []
    if word_count < 20:
        suggestions.append(
            f"Expand your answer beyond {word_count} words. Aim for {ideal_min}–{ideal_max} words covering definition, how it works, and an example."
        )
    elif word_count < ideal_min:
        suggestions.append(
            f"Your answer is concise ({word_count} words). Adding a short concrete example or trade-off will make it stronger."
        )
    elif word_count > ideal_max + 120:
        suggestions.append(
            "Your answer is quite long. Tighten repeated points so interviewers can follow your key message quickly."
        )

    if missing:
        top_missing = ", ".join(missing[:4])
        suggestions.append(f"Try incorporating these missing key concepts: {top_missing}.")

    if relevance_ratio < 0.45:
        suggestions.append(
            "Directly address the core terms in the question in your opening sentence so your answer stays focused."
        )

    if marker_hits == 0:
        if question_type == "hr":
            suggestions.append(
                "Use the STAR structure (Situation, Task, Action, Result) and mention a measurable outcome or what you learned."
            )
        else:
            suggestions.append(
                "Include a brief example (e.g., 'for example', 'such as') or mention advantages, limitations, or complexity."
            )

    if len(sentences) < 2 and not has_bullets:
        suggestions.append(
            "Break your response into 2–4 clear sentences or bullet points to improve readability."
        )

    if not suggestions:
        suggestions.append(
            "Great coverage and structure! Practice delivering this answer aloud in 60–90 seconds for interview confidence."
        )

    return {
        "score": total_score,
        "rating": rating,
        "word_count": word_count,
        "sentence_count": len(sentences),
        "concepts_covered": covered,
        "missing_concepts": missing,
        "suggestions": suggestions,
        "breakdown": {
            "keyword_coverage": {"score": coverage_score, "max": 50},
            "question_relevance": {"score": relevance_score, "max": 20},
            "answer_length": {"score": length_score, "max": 15},
            "structure_clarity": {"score": structure_score, "max": 15},
        },
        "evaluator_note": "Scored using a transparent rule-based Python keyword and structure analyzer (no external AI API).",
    }

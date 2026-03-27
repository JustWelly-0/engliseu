import difflib
import re


def normalize_word(word: str) -> str:
    """Lowercase and strip punctuation for comparison."""
    return re.sub(r"[^\w]", "", word.lower())


def compare_transcription(expected: str, actual: str) -> list[dict]:
    """
    Compare expected script vs actual STT transcription.
    Returns list of words with match status.

    Each item: {word: str, expected: str, match: bool, similarity: float}
    """
    expected_words = expected.split()
    actual_words = actual.split()

    result = []
    matcher = difflib.SequenceMatcher(
        None,
        [normalize_word(w) for w in expected_words],
        [normalize_word(w) for w in actual_words],
    )

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                result.append(
                    {
                        "word": expected_words[i1 + k],
                        "expected": expected_words[i1 + k],
                        "actual": actual_words[j1 + k] if (j1 + k) < len(actual_words) else "",
                        "match": True,
                        "similarity": 1.0,
                    }
                )
        elif tag == "replace":
            for k in range(max(i2 - i1, j2 - j1)):
                exp_w = expected_words[i1 + k] if (i1 + k) < i2 else ""
                act_w = actual_words[j1 + k] if (j1 + k) < j2 else ""
                sim = difflib.SequenceMatcher(
                    None, normalize_word(exp_w), normalize_word(act_w)
                ).ratio()
                result.append(
                    {
                        "word": exp_w or act_w,
                        "expected": exp_w,
                        "actual": act_w,
                        "match": sim > 0.8,  # fuzzy threshold
                        "similarity": round(sim, 2),
                    }
                )
        elif tag == "delete":
            for k in range(i1, i2):
                result.append(
                    {
                        "word": expected_words[k],
                        "expected": expected_words[k],
                        "actual": "",
                        "match": False,
                        "similarity": 0.0,
                    }
                )
        elif tag == "insert":
            for k in range(j1, j2):
                result.append(
                    {
                        "word": actual_words[k],
                        "expected": "",
                        "actual": actual_words[k],
                        "match": False,
                        "similarity": 0.0,
                    }
                )

    return result


def calculate_accuracy(comparison: list[dict]) -> float:
    """Calculate overall pronunciation accuracy as percentage."""
    if not comparison:
        return 0.0
    correct = sum(1 for w in comparison if w["match"])
    return round((correct / len(comparison)) * 100, 1)

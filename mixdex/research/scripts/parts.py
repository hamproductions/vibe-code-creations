"""The start (発動) and the ending (延長) of a MIX as words with hits, from hits.py."""
import math

from hits import ENDINGS, SAME, STARTS, places
from spoken import bunched, morae

HELD, SHORT = 3, 0.7


def romaji(parts):
    text, doubled = "", False
    for kana, letters in parts:
        text += ("t" if letters.startswith("ch") else letters[:1]) + letters if doubled else letters
        doubled = kana == "ッ"
    return text


def placed(text, beats, token, until):
    """Every word with its hits. A long last sound is held up to the next word."""
    words, all_beats = [], places(beats)
    for n, (word, hits) in enumerate(zip(text.split(), all_beats, strict=True)):
        parts = morae(word)
        heads = [m for m, (_, letters) in enumerate(parts) if letters and m not in bunched(word)]
        at = [None] * len(parts)
        for m, beat in zip(heads, hits, strict=True):
            at[m] = beat
        following = all_beats[n + 1][0] if n + 1 < len(all_beats) else until
        held = HELD if word.endswith("ー") or len(parts) == 1 else SHORT
        words.append({"token": token(n), "text": word, "ro": romaji(parts), "at": at, "end": round(min(hits[-1] + held, following - 0.1), 2)})
    return words


def starter(slug):
    """Words and claps before beat 0."""
    if slug not in STARTS:
        return [], []
    text, beats, claps = STARTS[slug]
    return placed(text, beats, lambda n: -1, 0), claps


def ending(slug, first_token):
    """An ending fills whole blocks of two bars."""
    if slug not in ENDINGS:
        return None
    text, beats, claps, takes = ENDINGS[slug]
    last = places(beats)[-1][-1]
    size = math.ceil((last + 0.5) / 8) * 8
    return {"beats": size, "words": placed(text, beats, lambda n: first_token + n, size), "claps": claps, "takes": len(takes)}


def copies(rhythms):
    """A chant that is listed twice shares its measurement and gets its own start."""
    for slug, source in SAME.items():
        opening, claps = starter(slug)
        words, claps = opening + rhythms[source]["words"], [*claps, *rhythms[source]["claps"]]
        yield slug, {**rhythms[source], "words": words, "claps": claps, "lead": lead(words, claps)}


def lead(words, claps):
    """The voice file starts one beat before the bar that the first word or clap is in."""
    return 1 + 4 * max(0, math.ceil(-min([words[0]["at"][0], *claps]) / 4))

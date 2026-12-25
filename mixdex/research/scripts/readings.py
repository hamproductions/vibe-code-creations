"""Rhythms read off the beat sheets (sheet.py) before scoring. One number per word: the beat it starts on, counted from a bar line.

They are only starting points. consensus.py tests each one against every recording, moves words the sound disagrees with,
and drops the reading when a plain guess or a free search scores better.
"""

OFFBEAT = [1, 3, 5, 7, 9, 11, 13]

READINGS = {
    "standard": OFFBEAT,
    "standard-10": [*OFFBEAT, 17, 19],
    "japanese": [*OFFBEAT, 14],
    "japanese-10": [*OFFBEAT, 17, 19],
    "ainu-zenkyou": OFFBEAT,
    "enchou": [1, 3, 5, 7, 9, 11, 12],
    "world-chaos": [0, 2, 4, 6, 8, 10, 12, 14, 17, 19, 21, 23, 25, 27, 28, 29, 30],
    "konton-short": [1, 3, 5, 7, 9, 12],
    "kahen-3ren": [0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26, 29, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 44, 45, 46, 48, 49, 52, 53, 56, 58, 60, 61],
    "myohon-square": [0, 2, 4, 5, 6, 8, 9, 10, 12],
    "gachikoi": [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60],
    "ginga": [0, 2, 4, 8, 10, 12, 16, 18, 20, 22, 24, 26, 28, 32, 34, 36, 40, 44],
    "pan-short": [0, 1, 2, 3, 4, 6, 8, 9.5, 11.5, 13.5, 16, 17, 20, 21, 24, 26, 28, 29],
    "accele": [1, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 19, 21, 23, 24, 25, 26, 27, 28, 28.5, 29, 30, 30.5, 31, 32, 32.5, 33, 33.5, 34, 34.5,
               36, 36.5, 37, 37.5, 38, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63, 65],
    "ainu-nichi": [0, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30],
    "italian": [1, 3, 5, 7, 9.5, 12, 15],
    "tanbo": [0, 1, 2, 4, 5, 6, 8, 10, 13, 16, 20, 24, 28, 32, 36, 40, 42, 45],
    "hogwarts": [0, 2, 4, 6, 8, 12, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60],
}

# In these the bursts of sound start exactly on the reading, so words are not moved off it.
PINNED = {"japanese"}

TAIGA = [0, 0.25, 0.667]

# Words set by hand from the beat sheets, most of them named by the independent reviewer: (row, word): beat of every sounding mora.
CORRECTED = {
    "standard": {(r, w): [r * 4 + w * 2 + 1 + step for step in TAIGA] for r in range(3) for w in range(2)} | {(3, 0): [13, 14.25]},
    "japanese": {(0, 0): [1, 1.5], (3, 1): [14, 14.667]},
    "italian": {(0, 0): [1, 1.25, 1.75], (0, 1): [3, 3.75]},
    "ainu-nichi": {(0, 0): [0, 1.25, 1.5], (0, 1): [2, 2.5], (1, 0): [4, 4.5], (2, 0): [8, 8.5], (2, 2): [10, 10.5], (4, 2): [18, 18.5], (6, 3): [27, 27.5, 27.75]},
    "world-chaos": {(0, 0): [0], (1, 3): [14, 15, 15.5], (2, 0): [17, 17.5]},
    "hogwarts": {(5, 0): [21, 22, 22.5], (10, 0): [40, 40.5, 41, 41.5, 42, 42.5], (11, 0): [43, 44, 44.5, 45, 45.5], (15, 0): [60, 61, 61.5]},
    "gachikoi": {(6, 0): [24, 25, 25.5, 26, 26.5, 27.5], (10, 0): [39.75, 40.5, 41, 41.75, 42.5, 43, 43.5], (12, 0): [48, 48.5, 49, 49.5, 51, 51.5]},
    "ginga": {(1, 0): [8, 8.5, 9.5], (3, 0): [24, 24.5, 25], (3, 2): [28, 28.5, 29, 29.5, 30]},
    "kahen-3ren": {(0, 3): [5.75, 6.25, 6.75], (1, 2): [12, 12.5, 13, 13.5], (2, 6): [22, 22.5], (2, 7): [23, 23.5]},
    "myohon-square": {(1, 0): [4, 4.5, 4.75], (1, 1): [5, 5.5], (1, 2): [6, 6.667]},
    "pan-short": {(1, 1): [9.5, 10, 11.5], (2, 0): [16, 16.5], (2, 1): [17, 17.5, 18], (2, 3): [21, 21.5, 22]},
}

# The picture or the beat grid does not carry these, so they are published as not measured.
REJECTED = {"ainu-zenkyou": "singing covers the calls in the only clear recording", "accele": "the beat grid drifts in the second half of the only clear recording",
            "hogwarts": "one recording, and the match fell when the misplaced words were corrected"}

# The starter call, the same in all seven recordings of the three basic MIXes: a shout four beats before the first
# bar, then i, ku and zo. What is called before it could not be made out.
STARTER = {"words": [("シャー", [-4, None], -1.9), ("イクゾー", [-1.75, -1.5, -1, None], -0.1)], "for": ("standard", "japanese")}

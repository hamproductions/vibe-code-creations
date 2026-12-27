"""Which laid-out rhythms the app may show. Without a recording, a rhythm needs a page that writes the MIX line by line.

A line on the pages of 音質派 is two bars long. The lines of every MIX in here start on the beats this gives (checked on 2026-12-28).
A laid-out MIX that is in neither list keeps its words, but gets no rhythm and no voice: its beats would be made up.
"""
from added import ADDED

SITE = "https://xn--nzwp98desh.com"
PAGES = {
    "kahen-4ren": "/post/2018/08/22/1304/",
    "kahen-2": "/post/2018/08/22/1304/",
    "konton-short": "/post/2018/07/17/1098/",
    "konton-gyaku": "/post/2018/07/17/1098/",
    "konton-reverse": "/post/2018/07/17/1098/",
    "jp-gyaku": "/post/2023/03/22/9754/",
    "ginga-italian": "/post/2025/12/31/11924/",
    "thomas-james": "/post/2025/12/31/11895/",
    "hindi-accele": "/post/2025/12/31/11895/",
    "german-ura": "/post/2019/01/29/1994/",
    "rascal-gachikoi": "/post/2023/03/14/9725/",
    "rascal-ultimate": "/post/2023/03/14/9725/",
    "koshihikari": "/post/2018/09/18/1461/",
    "yousuiro": "/post/2018/09/18/1461/",
    "chikipa-sagozo": "/post/2018/02/06/70/",
    "yoruba": "/post/2023/02/08/8013/",
    "yoruba-2": "/post/2025/12/31/11903/",
    "yoruba-3": "/post/2025/12/31/11903/",
    "ainu-rain": "/post/2019/01/11/1940/",
    "ainu-sun": "/post/2019/01/11/1940/",
    "musashi": "/post/2018/08/23/1316/",
    "kurofuku": "/post/2018/09/14/1440/",
    "italian-ura": "/post/2022/11/29/7037/",
    "italian-3": "/post/2022/11/29/7037/",
    "korean": "/post/2023/02/08/8013/",
    "arabic": "/post/2023/02/08/8013/",
    "vietnamese": "/post/2023/02/08/8013/",
    "favoria": "/post/2023/05/17/9911/",
    "kahen-favoria": "/post/2019/04/25/2293/",
    "shichifuku": "/post/2019/03/07/2150/",
    "pizza": "/post/2018/04/25/386/",
    "seiza": "/post/2018/04/25/386/",
    "sankaku": "/post/2024/10/10/11380/",
    "gorgeous": "/post/2018/08/22/1309/",
    "gachikoi-shin": "/post/2018/02/06/70/",
    "tata-3-full": "/post/2023/03/22/9754/",
    "pan-2": "/post/2019/07/06/2447/",
}
# New MIXes with three uneven phrases in one line. The page does not say where the middle one starts.
UNCLEAR = ("spanish-koujou", "chuka", "hamburg", "izakaya")


def source(slug):
    if slug in PAGES:
        return SITE + PAGES[slug]
    return ADDED[slug][-1] if slug in ADDED and slug not in UNCLEAR else None


def sourced(table):
    """Leaves out what is neither measured nor written, and names the page of what is written."""
    kept = {}
    for slug, item in table.items():
        if item.get("takenFrom") is None:
            kept[slug] = item
        elif page := source(slug):
            kept[slug] = {**item, "written": page}
    return kept

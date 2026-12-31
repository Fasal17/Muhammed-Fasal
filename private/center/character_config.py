"""Shared validation for public builds and private character revisions."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "assets/character"
GESTURES = "idle breathe wave nod shake walk run sneak turn step backward jump land crouch balance drag celebrate dance bow stretch adjust watch think scratch pocket cross tap yawn sleep wake sit coffee type laptop clap salute facepalm highfive shrug thumbs wink pointLeft pointRight pointUp pointDown present read inspect hologram shades shield peek catch clean dizzy talk".split()
SECTIONS = "home about experience skills projects research certifications education resume contact footer".split()
TOPICS = (
    SECTIONS
    + "idle coffee sleep wake drag scroll light dark click joke celebrate curious error eggs".split()
)
FLAGS = "enabled desktop tablet mobile theme hologram thoughts idle eggs assistant tour".split()
OPTIONS = dict(
    position=["left", "right"],
    size=[0.8, 1, 1.25, 1.5],
    outfit=["professional", "cyber", "developer", "galaxy"],
    personality=["friendly", "professional", "funny", "quiet", "custom"],
    quality=["auto", "low", "medium", "high"],
)
LIMITS = dict(
    lighting=[0.3, 2],
    shadow=[0, 1],
    humor=[0, 1],
    reactions=[0, 1],
    interval=[5, 180],
    speed=[0.5, 2],
    walk=[60, 300],
    run=[150, 650],
    sleep=[65, 900],
    answerLength=[60, 800],
    fps=[12, 60],
)
LISTS = dict(
    disabledGestures=GESTURES[1:],
    disabledTopics=TOPICS,
    sources=SECTIONS,
    suggestions=SECTIONS[1:-1],
)


def check(test, field):
    if not test:
        raise ValueError("Check character field " + field)


def message(t, size):
    return type(t) is str and 0 < len(t) <= size and t.isprintable() and t.strip()


def validate(data):
    check(type(data) is dict and set(data) == {"settings", "thoughts"}, "files")
    s, lines = data["settings"], data["thoughts"]
    check(
        type(s) is dict
        and set(s)
        == set(FLAGS)
        | OPTIONS.keys()
        | LIMITS.keys()
        | LISTS.keys()
        | {"accent", "name", "sections", "unknown"},
        "settings",
    )
    check(message(s["name"], 36) and message(s["unknown"], 300), "name or fallback")
    check(
        type(s["accent"]) is str and re.fullmatch("#[0-9a-fA-F]{6}", s["accent"]),
        "accent",
    )
    for k in FLAGS:
        check(type(s[k]) is bool, k)
    for k, values in OPTIONS.items():
        check(type(s[k]) is not bool and s[k] in values, k)
    for k, (low, high) in LIMITS.items():
        check(type(s[k]) in (int, float) and low <= s[k] <= high, k)
    for k, choices in LISTS.items():
        a = s[k]
        check(
            type(a) is list
            and len(a) <= len(choices)
            and all(v in choices for v in a)
            and len(set(a)) == len(a),
            k,
        )
    check(
        type(s["sections"]) is dict
        and s["sections"].keys() <= set(SECTIONS)
        and all(v in GESTURES for v in s["sections"].values()),
        "sections",
    )
    check(type(lines) is dict and set(lines) == set(TOPICS), "categories")
    for k, a in lines.items():
        check(type(a) is list and len(a) <= 60 and all(message(t, 180) for t in a), k)
    check(len(json.dumps(data, ensure_ascii=False)) <= 60000, "total length")
    return data


def read_config(root=ROOT):
    return validate(
        {
            name: json.loads((root / (name + ".json")).read_text())
            for name in ("settings", "thoughts")
        }
    )

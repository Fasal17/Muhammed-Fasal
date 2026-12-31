"""Prepare a local-only Sveltia configuration for a non-production Git branch."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(repo / "private"))
from center.character_config import (
    read_config,
    LIMITS,
    OPTIONS,
    LISTS,
    GESTURES,
    SECTIONS,
)


def field(name, value):
    widget = "string"
    extra = {}
    if name in LIMITS:
        low, high = LIMITS[name]
        widget = "number"
        extra = dict(
            min=low,
            max=high,
            value_type="float" if high <= 2 else "int",
            step=0.05 if high <= 2 else 1,
        )
    elif name == "size":
        widget = "number"
        extra = dict(
            min=0.8,
            max=1.5,
            step=0.05,
            value_type="float",
            hint="Choose 0.8, 1, 1.25 or 1.5",
        )
    elif name in OPTIONS:
        widget, extra = "select", dict(options=OPTIONS[name])
    elif name in LISTS:
        widget, extra = (
            "select",
            dict(options=LISTS[name], multiple=True, required=False),
        )
    elif name == "sections":
        widget, extra = (
            "object",
            dict(
                fields=[
                    dict(
                        name=k,
                        label=k,
                        widget="select",
                        options=GESTURES,
                        required=False,
                    )
                    for k in SECTIONS
                ]
            ),
        )
    elif type(value) is bool:
        widget = "boolean"
    elif type(value) is list:
        widget, extra = (
            "list",
            dict(
                field=dict(name="thought", label="Thought", widget="string"),
                required=False,
            ),
        )
    return dict(name=name, label=name, widget=widget, **extra)


def generate(target):
    branch = subprocess.check_output(
        ["git", "branch", "--show-current"], cwd=repo, text=True
    ).strip()
    if not branch.startswith("feature/"):
        raise ValueError("Use a feature/ branch for editing")
    files = []
    for name, values in read_config().items():
        files.append(
            dict(
                name=name,
                label=name,
                file=f"assets/character/{name}.json",
                format="json",
                fields=[field(k, v) for k, v in values.items()],
            )
        )
    config = dict(
        backend=dict(name="github", repo="Fasal17/Muhammed-Fasal", branch=branch),
        media_folder="assets/character",
        collections=[dict(name="character", label="Mini Fasal", files=files)],
    )
    target = target.resolve()
    if target.is_relative_to(repo):
        raise ValueError("Choose an empty location outside the checkout")
    target.mkdir()
    shutil.copyfile(repo / "admin/index.html", target / "index.html")
    (target / "config.yml").write_text(json.dumps(config, indent=2))
    print("Local Sveltia files for", branch, "in", target)


if __name__ == "__main__":
    generate(Path(sys.argv[1]))

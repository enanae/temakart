"""Prints a short Markdown summary of one conversion for the Actions page.

Usage: python summary.py v1|v2 OUT_DIR
"""
import json
import sys
from pathlib import Path

version, out = sys.argv[1], Path(sys.argv[2])
print(f"## NB-SBERT {version}\n")
verify = out / f"verify-{version}.json"
if verify.exists():
    print("| Copy | Texts | Lowest cosine to original | Mean cosine | Same nearest neighbour |")
    print("|---|---|---|---|---|")
    for r in json.loads(verify.read_text()):
        print(f"| {r['copy']} | {r['texts']} | {r['min_cosine']:.5f} | {r['mean_cosine']:.5f} | {r['same_nearest_neighbour']:.1%} |")
browser = out / f"browser-{version}.json"
if browser.exists():
    b = json.loads(browser.read_text())
    print("\n| Unit | Neighbours (beyond copies) | Typed search | Clusters | Units per second |")
    print("|---|---|---|---|---|")
    for kind, k in b["kinds"].items():
        print(f"| {kind} | {k['neighbourLiftBeyondCopies']:.2f} | {k['search']['meanAveragePrecision']['description']:.2f} "
              f"| {k['clusterF1']['mean']:.2f} | {k['unitsPerSecond']:.1f} |")
    print(f"\nProbes passed: {b['probes']['passed']} (nynorsk or dialect) / {b['probes']['passedInBokmal']} (bokmål) of {b['probes']['total']}. "
          f"Peak WebAssembly memory: {b['peakMB']['wasm']:.0f} MB.")
sums = out / f"nb-sbert-{version}-base" / "SHA256SUMS"
if sums.exists():
    print("\n```\n" + sums.read_text() + "```")

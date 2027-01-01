"""Rebuild the White Tiger from source. Requires NumPy, SciPy, Pillow and a C++17 compiler for fur."""
import argparse
from pathlib import Path
import numpy as np

from coat import Coat
from head import head
from eyes import eyes
from muzzle import mouth
from vrm import Avatar, LIVE


def build():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=LIVE / "S18-Tiger-1.0.vrm")
    parser.add_argument("--density", type=float, default=1., help="Scale the number of guard hairs")
    parser.add_argument("--portrait", action="store_true", help="Only build the head for sculpt reviews")
    args = parser.parse_args()
    if not np.isfinite(args.density) or args.density < 0:
        parser.error("--density must be a non-negative finite number")
    model = Avatar()
    fur = Coat(model, args.density)
    head(model, fur)
    eyes(model, fur)
    # Haunches and paws should not get a different groom every time the
    # number of tufts on the face changes. Each region has its own stream.
    fur.rng = np.random.default_rng(892)
    mouth(model, fur)
    if not args.portrait:
        from body import body
        fur.rng = np.random.default_rng(893)
        body(model, fur)
    fur.finish()
    model.save(args.output)


if __name__ == "__main__":
    build()

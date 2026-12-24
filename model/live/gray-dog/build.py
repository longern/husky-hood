"""Rebuild 灰犬: python3 model/live/gray-dog/build.py [--output FILE]."""
from pathlib import Path
import argparse

from avatar import Dog, LIVE, LIGHT, COAT, GOLD, BLUE, PINK, INK, rgb
from face import head
from muzzle import mouth


def build(path,portrait=False):
    m=Dog()
    for name,color,width in [
        ("Ink",INK,0),("Fur",COAT,6.95),("Snow tuft",LIGHT,7),("Smoke",COAT,0),
        ("Pearl",LIGHT,0),("Teeth",LIGHT,3.33),
        ("Ivory",LIGHT,6.95),("Petal",PINK,4.4),
        ]:
        m.material(name,color,width,shade=1)
    head(m)
    mouth(m)
    if not portrait:
        from suit import suit
        suit(m)
    m.save(path)


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output',type=Path,default=LIVE/'GrayDog-1.0.vrm')
    p.add_argument('--portrait',action='store_true')
    args=p.parse_args()
    build(args.output,args.portrait)

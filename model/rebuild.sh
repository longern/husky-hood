#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
export OPENBLAS_NUM_THREADS=1
PITCH=.815 python model/build.py
python model/ao.py
python model/finish.py
python model/combine.py
python model/validate.py
python model/prepare-guide.py
python model/guide.py

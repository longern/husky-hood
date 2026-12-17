"""Bake a periodic 48 mm detail normal for the S11 preview and Blender shader."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def bake(size=256):
    rng = np.random.default_rng(56011)
    slopes = np.zeros((size, size, 2))
    # Derivatives of two smooth, tileable height fields. No broad undulations.
    for sigma, weight in ((0.76, 0.86), (1.85, 0.50)):
        height = rng.standard_normal((size, size))
        dx = gaussian_filter(height, sigma, order=(0, 1), mode="wrap")
        dy = gaussian_filter(height, sigma, order=(1, 0), mode="wrap")
        gradient = np.stack((-dx, dy), axis=-1)  # UV +V is up
        slopes += gradient * (weight / gradient.std())
    n = np.ones((size, size, 3))
    n[..., :2] = 0.17 * slopes
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.rint((n + 1) * 127.5).astype("uint8")


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "docs" / "Latex-grain.png"
    Image.fromarray(bake()).save(path)

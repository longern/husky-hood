"""Stroke map for three-colour paint. The values below are warm white
coverage, in percent, over a graphite foundation, on 10 px stations.
These are curves of broad pigment coverage; do not bake eyelids, irises,
shadows or reflections from a portrait onto an aperture."""
import numpy as np
from scipy.ndimage import gaussian_filter,map_coordinates
from scipy.interpolate import RectBivariateSpline
import json
def percent(pts):
 return np.array(pts)
areas=percent([
[290, 1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
[301, 1,1,2,3,4,3,3,1,1,1,1,1,1,1,1,1,1],
[309, 2,2,4,5,8,8,7,5,1,1,1,1,1,1,1,1,1],
[317, 3,3,5,9,15,22,23,15,4,1,1,1,1,1,1,1,1],
[325, 5,4,7,15,37,56,52,35,11,2,1,1,1,1,1,1,1],
[333, 8,6,9,26,69,90,85,64,25,4,1,1,1,1,1,1,1],
[341, 12,8,12,51,90,98,96,84,44,12,2,1,1,1,1,1,1],
[349, 20,9,16,73,99,100,100,96,75,34,5,1,1,1,1,1,1],
[357, 41,13,22,87,100,100,100,96,91,63,26,4,1,1,1,1,1],
[365, 63,19,28,87,100,100,100,96,92,87,71,22,3,1,1,1,1],
[373, 76,31,29,84,100,100,98,97,98,95,87,63,15,2,1,1,1],
[381, 83,41,28,82,96,98,98,98,98,96,87,75,44,7,1,1,1],
[389, 88,53,26,75,92,94,96,97,97,95,83,74,55,13,2,1,1],
[397, 95,62,17,60,82,95,97,97,97,95,80,66,52,19,2,1,1],
[405, 99,76,13,43,64,91,96,97,97,95,80,65,56,22,5,1,1],
[413, 100,88,14,17,42,80,90,97,97,97,91,86,72,42,15,4,1],
[421, 100,94,26,7,16,57,88,97,98,98,94,88,78,62,48,25,9],
[429, 100,97,56,26,14,43,76,92,98,98,97,92,87,78,74,61,43],
[437, 100,99,79,60,40,55,83,98,99,99,98,96,91,87,79,78,69],
[445, 100,99,90,89,75,81,97,99,99,99,99,97,93,90,88,83,79],
[458, 100,100,100,99,98,97,100,100,100,100,99,98,98,95,92,88,87],
[478, 100,100,100,100,100,100,100,100,100,100,100,100,100,100,99,98,97]
])
# The art's brow peaks sit approximately 84 projected pixels above
# the carrier's eyes and are centred 55–60 pixels from the seam.
def blaze(x,y,z):
 u=np.clip(1.93*x,0,160)
 v=np.clip(407.-(y-176.5)*1.91,290,478)
 interp=RectBivariateSpline(areas[:,0],np.arange(0,161,10),areas[:,1:]*.01)
 return 1.-np.clip(interp.ev(v,u),0,1)

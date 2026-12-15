from design import *
import os
g=np.load('build/outer.npz')
m=tr.Trimesh(g['v'],g['f'],process=False)
x,y,z=m.vertices.T
x=abs(x)
v=V(y)
s=1323-z/Z
ao=np.load('build/ao.npy') if os.environ.get('NO_AO') is None else np.zeros_like(x)
def ink(distance,feather):
 return remap(distance,-feather,feather)
def mix(a,b,t):return a+(b-a)*t[:,None]
# Tapered twin brow pattern measured on front cheek; transition to
# the occipital cap with the sweep of the zygoma in the side drawing.
theta=np.degrees(np.arctan2(x,z))
# The paired arches of the blaze are round, not straight wedges.
# Work in the frontal view first, and progressively switch to the side
# reference to fit the profile of the cheek at the oblique tangency.
rim=spline([(0,392),(12,411),(19,402),(22,364),(25,345),(30,332),(37,329),(44,336),(50,352),(56,361),(66,370),(75,381),(82,382),(90,405),(102,446)],False)
sweep=spline([(0,340),(39,366),(45,393),(52,412),(63,426),(73,439),(81,456),(88,477),(94,512),(99,583),(110,634),(125,658),(160,679),(180,683)],False)
border=rim(x)+(sweep(theta)-rim(x))*remap(theta,32,61)
blaze=spline([(282,-10),(329,-8),(353,-3),(370,1.85),(390,5.5),(416,9.6),(450,14.9),(493,28.1)],False)
whiteStripe=ink(blaze(v)-x,8.15)*remap(z,55,88)
shade=ink(border-v,40+16*remap(theta,46,98))*(1-whiteStripe)
shade*=.99-.32*remap(x,24,7)*remap(v,323,410)*remap(z,60,89)
taper=remap(v,690,625)*remap(s,1190,1280)
shade*=high(taper,remap(v,564,450))
ex=lateral_coord(x,y)
pin,well,depth,u,pr=ears(ex,y,z)
earpaint=ink(2.32-well,6.35)*ink(depth-.04,.17)*remap(216+.74*(79-ex)+.008*(ex-62)**2-y,7,-6)*ink(2.23-pr,6.55)
# Keep warm white on the face of the pinna. The field from the
# hollow must fall off before it reaches the scalp below the rim.
front_edge=52.6-.195*high(280-y,0)-.005*high(269-y,0)**2
earpaint*=remap(front_edge-z,-4.7,6.0)+(1-remap(front_edge-z,-4.7,6.0))*remap(y,276,298)
earpaint*=remap(y,331,317)
shade*=1-earpaint
d,b,U=ocular(x,y,z)
canthus=blob((x-17)/7.7)*blob((y-170)/9.6)*remap(z,79,100)
shade=high(shade,.61*canthus)
from arches import blaze as traced
registered=remap(theta,54,33)*remap(z,53,92)*remap(y,130,147)*remap(y,264,239)
# A continuous broad paint transition across the crown and temples.
blazon=traced(x*.981,176.5+(y-176.5)*.924,z)
shade=shade+(blazon-shade)*registered
shade*=1-.21*blob((x-19.8)/10.3)*blob((y-173)/14.1)*remap(z,70,89)
shade*=1-.15*blob((x-57.6)/16)*blob((y-183.5)/20.)*remap(z,45,80)
from arches import brow_sweep
shade=brow_sweep(x,y,z,shade)
# Less diffuse at the upper lid. The only black line is the slim lip seam.
lid=remap(z,79,96)*ink(1.1-d,3.1)
shade=high(shade,lid*(.015+.60*remap(b,-1.,5.9)))
realx,realy,realz=x,y,z
x,y,z=local(x,y,z)
nosepad,port=nose(x,y,z)
# One continuous, rounded triangular leather field, wrapping over
# both alar lobes, with a single return tucked under the septum.
half=20.78-7.54*remap(y,110,96)
zone=abs(x/half)**2.46+abs((y-114.2)/(16.24+1.3*remap(y,110,103)))**2.4
# The hide wraps over the alar fold. Use the same 3-D lobe as the
# sculpt, so the boundary on the side follows the leather return.
pad=ink(1-zone,.123)*remap(z,167.7,173)
# Extend around the sides of the cap, feathering into the warm white
# on a rounded line when seen in profile.
wing=blob((y-116.)/10.8)*remap(x,13.,19.)
wrap=ink(1.57+1.58*wing-nosepad,1.28)*remap(z,167,172)
pad=high(pad,wrap*remap(y,93.5,101.5))
pad=high(pad,ink(.83-port,1.05)*remap(z,168,174)*remap(x,20.4,18))
slit=lips(x,y,z)
end=blob((z-107.2)/8.1)
line=ink(.61+1.22*end-abs(slit+.06),.84)*remap(z,98,107)*remap(z,168,159)*remap(x,52,43)
line*=(1-.849*remap(z,112,132)*remap(x,5,20))*(1-.22*remap(x,39,48))
filtrum=ink(.65-x,.74)*remap(slit,-.38,1.32)*remap(y,114,101)*remap(z,146,158)
black=high(high(pad,line),filtrum)
ivory=np.array([.899,.831,.766])
charcoal=np.array([.067,.062,.065])
carbon=np.array([.0085,.0071,.0074])
c=mix(ivory,charcoal,shade)
c=mix(c,carbon,black)
np.savez('build/regions.npz',dark=shade,black=black)
seed=np.random.default_rng(56)
c*=1+(pad**7*(.39*seed.standard_normal(len(x))+2.92*remap(y,109,120)))[:,None]
c*=1+(pad**7*4.15*blob((y-119.6)/1.78)*blob(x/12.3)*remap(z,181,187))[:,None]
c*=1-(.19*blob((nosepad-1.88)/2.5)*remap(z,151,165))[:,None]
c*=1-(.977*ink(2.45-port,1.58)*pad)[:,None]
# Diffuse occlusion under the lip overhang and under the nostrils.
c*=1-(.17*blob((slit+1.11)/2.07)*remap(z,95,137)*blob(x/28.7))[:,None]
c*=1-(.34*blob((y-96)/7.5)*remap(z,145,160)*blob(x/14.2))[:,None]
x,y,z=realx,realy,realz
c*=1-((.46*ao+.46*remap(ao,.63,1))*(1-.55*remap(z,77,95)*blob((y-175)/11)*blob((x-32)/18)))[:,None]
c*=1+(.155*earpaint)[:,None]
c*=1-(.29*earpaint*blob((u+2.3)/14.6)*blob((y-272)/34))[:,None]*np.array([.64,.94,1.08])
c*=1-(.13*earpaint*remap(y,299,267)*remap(z,20,34))[:,None]
# Model units are millimetres up to this point; glTF uses metres.
m.apply_scale(.001)
m.visual=tr.visual.TextureVisuals(material=tr.visual.material.PBRMaterial(name='Ivory • graphite • onyx',baseColorFactor=[255]*4,roughnessFactor=.545,metallicFactor=0.0))
m.visual.vertex_attributes['color']=np.column_stack([np.clip(c*255,0,255).astype('uint8'),np.full(len(c),255,'uint8')])
sc=tr.Scene()
sc.add_geometry(m,geom_name='Latex',node_name='Latex')
from fastener import attach
attach(sc,m,c)
sc.export('docs/Husky.glb',include_normals=True)
print('export',m.bounds)

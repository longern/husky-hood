from geom import *
from scipy.ndimage import gaussian_filter
def join(a,b,r):
 return np.minimum(a,b)-np.maximum(r-np.abs(a-b),0)**2/(4*r)
def ell(x,y,z,a,b,c):
 return (np.sqrt((x/a)**2+(y/b)**2+(z/c)**2)-1)*min(a,b,c)
def cap(x,y,z,p,q,r0,r1):
 x=x-p[0];y=y-p[1];z=z-p[2]
 a,b,c=np.subtract(q,p).astype('f')
 t=np.clip((a*x+b*y+c*z)/(a*a+b*b+c*c),0,1)
 return np.sqrt((x-a*t)**2+(y-b*t)**2+(z-c*t)**2)-lerp(r0,r1,t)
def section(t,p):
 arg=np.asarray(p)
 return [i.reshape(t.shape) for i in spline(t.ravel(),arg)]
# x is out along arm, y height, z forward. dimensions in mm.
torso=[(831,27,25,0),(854,103,61,-1),(895,141,88,-4),(948,164,103,-6),(990,165,105,-1),(1050,149,97,3),(1111,142,92,4),(1178,151,99,2),(1245,169,111,0),(1313,184,120,-4),(1356,188,115,-8),(1397,181,104,-13),(1434,158,91,-17),(1460,129,78,-17),(1485,85,63,-17),(1509,61,51,-15),(1535,58,56,-15),(1560,57,57,-13),(1595,53,50,-14)]
legs=[(11,113,30,35,-24),(74,113,34,41,-12),(119,113,33,42,-10),(170,112,39,44,-11),(240,110,48,56,-19),(313,105,60,70,-20),(366,101,61,66,-13),(426,99,53,54,-1),(482,99,53,60,11),(524,98,56,60,8),(586,95,68,76,7),(665,93,80,93,6),(747,91,86,101,2),(815,87,88,104,-2),(872,85,89,104,-7),(927,80,83,103,-9),(975,77,68,81,-7),(1012,68,50,55,-5)]
arms=[(123,1399,48,67,-12),(168,1398,65,77,-9),(205,1397,68,75,-7),(238,1395,65,70,-4),(279,1391,58,61,-2),(331,1387,57,61,-2),(382,1385,53,57,-1),(440,1384,40,43,1),(475,1384,39,41,2),(521,1385,45,48,3),(559,1386,45,48,4),(619,1388,36,40,6),(686,1389,26,32,8),(733,1389,22,32,9),(761,1389,24,37,10),(790,1389,22,40,11)]
fingers=[(800, 46,886,55,12.3),(805,22,902,25,12.45),(803,-1,894,-4,11.9),(797,-22,873,-32,10.8)]
thumb=[(754,1384,37),(772,1376,58),(798,1372,76),(825,1372,88)]
def field(x,y,z,key):
 if key=='core':
  a,b,cz=section(y,torso)
  power=2+.24*smooth(y,1510,1310)
  d=((x/a)**power+(np.abs(z-cz)/b)**power)**(1/power)
  d=(d-1)*np.minimum(a,b)
  d=np.maximum(d,np.maximum(834-y,y-1590))
  # Soft bilateral pectorals, latissimus and scapula on the athletic form.
  # Rounded shield-like pectoral folds and a softly defined sternum
  front=smooth(z,24,90)
  dist=((abs((x-77)/77))**2.32+(abs((y-1329-.045*x)/62))**2.32)**(1/2.32)
  d-=front*(12*np.exp(-dist**3.0)+5.5*np.exp(-dist**1.4))
  d+=front*2.9*np.exp(-((y-1260-.003*(x-53)**2)/15)**2-((x-72)/69)**4)
  d-=front*4*np.exp(-((y-1412-.14*x)/12)**2-((x-81)/80)**4)
  d+=front*5.2*np.exp(-(x/18)**2-((y-1424)/23)**2)
  d-=front*4*np.exp(-((x-47)/37)**2-((y-1145)/112)**2)
  d+=front*2.7*np.exp(-(x/10)**2-((y-1165)/129)**2)
  d-=front*3.5*np.exp(-((x-99-.25*(y-1120))/18)**2-((y-1105)/124)**2)
  for yy in [1133,1195]:
   d+=front*1.6*np.exp(-((y-yy+.09*x)/14)**2-((x-41)/44)**4)
  d-=6*np.exp(-((x-94)/59)**2-((y-1335)/80)**2)*smooth(z,-30,-83)
  d+=1.1*np.exp(-(x/16)**2-((y-1310)/80)**2)*smooth(z,10,85)
  d-=4*np.exp(-((x-53)/48)**2-((y-1165)/137)**2)*smooth(z,0,85)
  d+=6*np.exp(-(x/18)**2-((y-1255)/200)**2)*smooth(z,-43,-90)
  d=join(d,ell(x-80,y-931,z+54,86,100,69),29)
  d=join(d,cap(x,y,z,(31,1475,-28),(173,1421,-18),38,40),35)
  d=join(d,ell(x-182,y-1389,z+8,86,78,79),32)
  # Fit the undercollar to the hood's measured internal radius.
  theta=np.degrees(np.arctan2(x,z+15))
  radius=np.interp(theta, np.arange(0,181,15), [46,46.5,47,48,50,53,56,58,59,59,57,56,56])
  collar=np.hypot(x,z+15)-radius
  # trapezius fans onto the shoulder without a step below the neck
  flare=smooth(y,1503+34*smooth(theta,15,90),1436)*(27+15*smooth(theta,20,90))*(1-smooth(theta,100,178)*.69)
  collar=collar-flare
  t=smooth(y,1443,1501)
  d=lerp(d,collar,t)
  d=np.maximum(d,y-1580)
  cx,rx,rz,z0=section(y,legs)
  leg=(np.hypot((x-cx)/rx,(z-z0)/rz)-1)*rx
  leg=np.maximum(leg,y-1011)
  leg=join(leg,ell(x-100,y-485,z-48,41,51,27),12)
  leg=join(leg,ell(x-77,y-347,z+50,34,82,36),17)
  leg=join(leg,ell(x-111,y-708,z-67,61,138,35),18)
  leg-=5.8*np.exp(-((x-80+.16*(y-592))/25)**2-((y-579)/61)**2)*smooth(z,14,63)
  leg-=4.8*np.exp(-((x-136-.12*(y-668))/42)**2-((y-723)/131)**2)*smooth(z,0,62)
  leg-=2.7*np.exp(-((x-109+.08*(y-318))/14)**2-((y-307)/115)**2)*smooth(z,-5,32)
  d=join(d,leg,41)
  # Heel, instep, forefoot and four canine lobes
  ground=y
  u=x-113
  y=y+np.maximum(31-y,0)*.93
  shoe=ell(u,y-47,z+24,40,44,54)
  shoe=join(shoe,ell(u,y-42,z-75,53,37,105),24)
  shoe=join(shoe,cap(x,y,z,(113,94,7),(113,50,119),35,39),18)
  shoe=join(shoe,ell(u,y-42,z-110,58,37,49),16)
  for i,xx in enumerate([-43,-15,15,43]):
   l=[171,184,181,166][i]
   shoe=join(shoe,ell(u-xx,y-35,z-l+30,18.6,32,37),3.2)
  d=join(d,shoe,16)
  # Forefoot and heel share one footprint. Project the section at the widest
  # point down to ground level. Round just the bottom 4mm of the tread.
  d=-join(-d,ground-3,4.5)
  return d
 if key=='arm':
  cy,a,b,cz=section(x,arms)
  d=(np.hypot((y-cy)/a,(z-cz)/b)-1)*a
  d=np.maximum(d,np.maximum(x-764,124-x))
  d=join(d,ell(x-327,y-1383,z-39,97,42,34),15)
  d=join(d,ell(x-782,y-1388,z-10,52,26,47),16)
  d=join(d,ell(x-768,y-1371,z-28,26,14,23),10)
  for a,b,c,e,r in fingers:
   d=join(d,cap(x,y,z,(a,1388,b),(c-6,1384,e),r+2.8,r+.7),5.5)
  for i,(p,q) in enumerate(zip(thumb,thumb[1:])):
   d=join(d,cap(x,y,z,p,q,18-i*1.9,16-i*1.9),[10,6,4][i])
  return d
def make():
 X=np.r_[np.arange(0,720,3.),np.arange(720,930,1.45)]
 Y=np.r_[np.arange(-10,186,2.),np.arange(186,1302,3.6),np.arange(1302,1610,1.9)]
 Z=np.arange(-160,218,2.15)
 V=np.full((len(X),len(Y),len(Z)),500,dtype='f')
 x=X[:,None,None].astype('f');y=Y[None,:,None].astype('f');z=Z[None,None,:].astype('f')
 for j in range(0,len(Y),24):
  V[:108,j:j+24]=field(x[:108],y[:,j:j+24],z,'core')
 for j in range(np.searchsorted(Y,1250),np.searchsorted(Y,1510),20):
  k=np.s_[27:,j:j+20,:]
  V[k]=join(V[k],field(x[27:],y[:,j:j+20],z,'arm'),29)
 V=gaussian_filter(V,.8)
 v,f,_,_=marching_cubes(V,0)
 v=np.column_stack([np.interp(t,np.arange(len(a)),a) for t,a in zip(v.T,[X,Y,Z])])
 # Mirror along body center, welding the half before retopology.
 m=tr.Trimesh(np.vstack([v,v*[-1,1,1]]),np.vstack([f,f[:,::-1]+len(v)]),process=True)
 assert m.is_watertight
 print('body',len(m.faces),m.is_watertight,m.volume)
 if m.volume<0:m.invert()
 tr.smoothing.filter_taubin(m,lamb=.56,nu=.51,iterations=9)
 v,f=dec(m.vertices,m.faces,42200)
 print('reduced',v.min(0),v.max(0))
 np.savez_compressed('body.npz',v=v,f=f)
if __name__=='__main__':make()

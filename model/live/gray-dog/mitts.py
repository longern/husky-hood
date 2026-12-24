"""Four visible fingertips on a standard five-digit VRM hand.

Dimensions are wrist-relative mm. The positive axes point towards the
tips, the palm surface and the thumb respectively.
"""
import numpy as np
from geometry import PI, TAU, Patch, binding, oval, v3

# digits, distance along hand, lateral offset, radius, pad depth, yaw
pockets=[
    (("Thumb",), 92, 88, 33, 70, .45),
    (("Index",), 147, 34, 41, 61, .07),
    (("Middle",), 150, -32, 42, 61, -.03),
    (("Ring","Little"), 114, -88, 34, 63, -.23)]
joints=("Proximal","Intermediate","Distal")
thumb=("Metacarpal","Proximal","Distal")


def hand_bones(place):
    for digits,reach,z,r,depth,turn in pockets:
        for j,name in enumerate(digits):
            levels=thumb if name=="Thumb" else joints
            for i,level in enumerate(levels):
                along=reach+(-61,-23,7)[i]
                offset=z-(reach-along)*np.sin(turn)
                offset+=5*(len(digits)-1-2*j)
                place(name+level,693+along,1367-(23 if name=="Thumb" else 11),offset)


def mitt(m,s,side):
    hand=side+"Hand"
    m.doc["nodes"][m.bones[hand]]["extras"]={"fingerPockets":4}
    def point(x,d,z):
        return v3(s*(693+x),1367-d,z)

    glove=oval(point(42,0,0),[93,64,100],36,24).poles()
    m.add("Gloves","Ivory",glove,hand)
    def bean(x,y,z):
        # The pad sits on the rounded palm with an even rolled edge.
        a=x+s*(12*np.exp(-(z/24)**2)+4.6*(z/51)**2)
        reach=46+s*a
        skin=64*np.sqrt(1-((reach-42)/93)**2-(z/100)**2)
        # The heel straddles the wider cuff. Wrap that edge around
        # the sleeve too, rather than clipping a flat pad into it.
        heel=np.sqrt(np.maximum(0,69**2-z*z))-.17*reach
        skin=np.maximum(skin,heel)
        return v3(a,y-skin-7.9,z)
    pad=oval(point(46,0,0),[39.5,10.3,57],42,22,bean).poles()
    m.add("Palm","Petal",pad,hand)

    for digits,reach,z,r,depth,turn in pockets:
        levels=thumb if digits[0]=="Thumb" else joints
        def weights(part):
            x=abs(part.p[:,0])-693
            w=binding(x,(reach-100,hand),(reach-56,levels[0]),
                         (reach-21,levels[1]),(reach+6,levels[2]))
            if levels==joints:
                w[levels[2]]*=.5
                w[levels[1]]+=w[levels[2]]
            result={hand:w[hand]}
            # Keep a single outer pocket even for independent finger
            # tracks in other VRM hosts. Do not split the pad or nail.
            for name,share in zip(digits,(1.,) if len(digits)==1 else (.91,.09)):
                for key in levels:
                    result[side+name+key]=share*w[key]
            return result
        a,b=np.cos(turn),np.sin(turn)
        def place(x,d,k):
            return point(reach+x*a-k*b,d,z+x*b+k*a)
        def oval_part(tag,mat,x,d,rx,rd,rk):
            g=oval([0,0,0],[rx,rd,rk],28,18,lambda i,j,k:place(x+i,d+j,k)).poles()
            if s>0:
                g.n*=-1
                g.tris=g.tris[:,::-1]
            m.add(tag,mat,g,weights(g))
        oval_part("Fingers","Fur",-9,depth-r-12,r+18,r+2,r)
        oval_part("Palm","Petal",1,depth-13,.73*r,14,.65*r)
        def claw(u,v):
            t=.5-.5*np.cos(PI*v)
            width=r*.42*np.sin(PI*t)**.73
            x=r*(.60+1.08*t)
            d=depth-1.46*r+29*t*t
            return place(x,d+width*np.sin(TAU*u),width*np.cos(TAU*u))
        g=Patch(22,14,claw,reverse=s<0).poles()
        m.add("Finger nails","Teeth",g,weights(g))

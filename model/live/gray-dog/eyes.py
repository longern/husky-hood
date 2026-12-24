"""Curved sapphire eye panels with independent swept lids and brow keys."""
import numpy as np
from avatar import INK, LIGHT, rgb
from contours import trace
from geometry import PI, Patch, mix, smooth, v3
from sculpt import UNIT, EYE, world, mirror, reflected, shell
from face import front, opening_at


def iris():
    # UV in the portrait's left eye. Mirror the artwork, not the gaze direction.
    v,u=np.mgrid[0:1:480j,0:1:576j]
    x=294+294*u
    y=649+275*v
    r=np.hypot((x-483)/61,(y-772)/87)
    base=mix(LIGHT,rgb('d4d3cd'),smooth(749,722,y)*.39)
    ocean=mix(rgb('111a43'),rgb('006dff'),smooth(718,795,y))
    ocean=mix(ocean,rgb('189bff'),smooth(771,842,y))
    eye=mix(ocean,INK,smooth(.924,.968,r))
    surface=mix(eye,base,smooth(1,1.015,r))
    pupil=np.hypot((x-489)/25.8,(y-771)/47.2)
    surface=mix(surface,rgb('170e0a'),smooth(1,.95,pupil))
    spot=np.hypot((x-491)/14.1,(y-742)/16.45)
    return mix(surface,255,smooth(1,.92,spot))


def eyes(m):
    m.material("Iris",[255]*3,shade=1,image=iris())
    for s in (1,-1):
        eye(m,s)


def eye(m,s):
    # The right side of the portrait is the character's anatomical left.
    key="blinkRight" if s==1 else "blinkLeft"
    suffix="R" if s==1 else "L"
    def bounds(u):
        x=441-97*np.cos(PI*u)
        return x,*opening_at(x)

    def globe(u,v):
        x=294+294*u
        y=924-275*v
        return world(mirror(x,s),y,front(x,y)-1.32)
    lens=Patch(36,30,globe,reverse=s<0,closed=False)
    x=mirror(640+lens.p[:,0]/UNIT,s)
    y=780-(lens.p[:,1]-EYE)/UNIT
    lens.uv=np.stack((lens.u,1-lens.v),-1)
    def gaze(dx,dy):
        X=x+dx*s
        Y=y+dy
        return world(mirror(X,s),Y,front(X,Y))-world(mirror(x,s),y,front(x,y))
    m.add("Eyes","Iris",lens,targets={
        k:gaze(a,b) for k,a,b in [("lookLeft",30,0),("lookRight",-30,0),("lookUp",0,-20),("lookDown",0,21)]})

    for upper in (True,False):
        def cover(u,v,blink=0,happy=0,surprise=0):
            x,t,b,c,e=bounds(u)
            if upper:
                line=t+(c-t)*blink+e*(4*happy-6*surprise)
                y=line*(1-v)+(t-5.8*e)*v
            else:
                line=b+(c-b)*blink+e*(-16*happy+4*surprise)
                y=line*v+(b+(4.1+8*blink)*e)*(1-v)
            # Cover the corners all the way out to the rim when the eyes close.
            x=x+(x-441)*(.029+.112*blink)
            return world(mirror(x,s),y,front(x,y)+.42+.14*upper+.14*e)

        def rim(u,v,blink=0,happy=0,surprise=0):
            x,t,b,c,e=bounds(u)
            if upper:
                line=t+(c-t)*blink+e*(4*happy-6*surprise)
                w=(12+7.5*e**.69+4*u)*(1-.34*blink)
                # Round the ends by tapering the nib along the lid. Bending
                # the end columns backwards would fold them over on a blink.
                x=x-19*(1-smooth(.05,.30,u))*(1-.8*blink)+9*smooth(.78,1,u)*(1-.66*blink)
                tip=np.maximum(0,1-np.minimum(u,1-u)/.142)
                radius=np.sqrt(np.maximum(.001,1-tip**2))
                y=line+((.5-v)*radius-.354)*w+3*smooth(.74,.98,u)
            else:
                # Roll the lower edge around the canthi, perpendicular to the arc.
                line=b+(c-b)*blink+e*(-16*happy+4*surprise)
                x=x+(x-441)*(.147-.026*u)*(.91-v)*(1-.68*blink)
                y=line+(1-v-.19)*e**.8*(14-3*u)*(1-.57*blink)
            return world(mirror(x,s),y,front(x,y)+1.23+upper*.19)

        for piece,mat,tag,rows in [(cover,'Smoke','Lid',10),(rim,'Ink','Liner',8)]:
            part=Patch(44,rows,piece,reverse=s<0,closed=False)
            def offset(*a):return piece(part.u,part.v,*a)-part.p
            targets={key:offset(1),"relaxed":offset(.21),"happy":offset(0,1),"surprised":offset(0,0,1)}
            m.add(tag+('Top' if upper else 'Low')+suffix,mat,part,targets=targets)

    shape=trace((367,649),(390,605,418,589,466,604),(528,613,549,629,545,669),
                (542,690,527,691,508,686),(449,669,405,649,367,649),step=6)
    brow=shell(reflected(shape,s),lambda x,y:front(x,y)+2.3,spacing=10)
    a,h=brow.xy.T
    t=(mirror(a,s)-367)/178
    def tilt(d):
        return v3(0,-UNIT*d,front(a,h+d)-front(a,h))
    m.add("Brows","Pearl",brow,targets={"happy":tilt(-6-5*np.sin(t*PI)),"sad":tilt(41-78*t),
          "angry":tilt(44*t-27),"surprised":tilt(-28-15*np.sin(t*PI))})

"""Portable VRM 1.0 output for 灰犬. No renderer-specific material or animation code."""
from io import BytesIO
from pathlib import Path
import json
import struct

import numpy as np
from PIL import Image

from mitts import hand_bones


LIVE = (Path(__file__).resolve().parent / "../../../live").resolve()
NAME = "灰犬"
TAIL = np.array([[0,884,-105],[46,842,-285],[173,775,-394],[356,747,-438],
                 [537,765,-450],[702,857,-436],[827,1020,-362]],float)
# Shared swatches for the model and the packed UV panels. Texture samples are sRGB.
def rgb(h):
    return np.array(list(bytes.fromhex(h)),float)
INK = rgb("21130d")
COAT = rgb("45464a")
LIGHT = rgb("fffcf6")
GOLD = rgb("ff8810")
BLUE = rgb("087dff")
PINK = rgb("f79a91")


def linear(c):
    c=np.array(c)/255
    return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)


def skeleton():
    # Declare the rest pose here so the character is reproducible without
    # downloading another avatar or relying on its bone ordering.
    meta={"name":NAME,"version":"1.0","authors":["longern"],
          "licenseUrl":"https://vrm.dev/licenses/1.0/","avatarPermission":"onlyAuthor",
          "commercialUsage":"personalProfit","allowRedistribution":False,"modification":"allowModification"}
    gaze={"type":"expression","offsetFromHeadBone":[0,.067,.147]}
    for axis in ("HorizontalInner","HorizontalOuter","VerticalDown","VerticalUp"):
        gaze["rangeMap"+axis]={"inputMaxValue":40,"outputScale":1}
    pos={"hips":[0,890,0],"spine":[0,1028,-2],"chest":[0,1163,-6],
         "upperChest":[0,1296,0],"neck":[0,1443,0],"head":[0,1551,5]}
    for s,side in [(-1,"right"),(1,"left")]:
        def place(key,x,y,z):
            pos[side+key]=[s*x,y,z]
        place("Shoulder",66,1373,-12)
        place("UpperArm",176,1354,0)
        place("LowerArm",447,1365,20)
        place("Hand",693,1367,0)
        place("UpperLeg",133,867,0)
        place("LowerLeg",178,492,41)
        place("Foot",189,121,-29)
        place("Toes",202,68,102)
        hand_bones(place)
    for i,p in enumerate(TAIL):
        pos[f"Tail{i:02d}"]=p
    nodes=[{"name":"hips"}]
    ids={"hips":0}

    def chain(parent, children):
        for name in children:
            index=len(nodes)
            nodes[ids[parent]].setdefault("children",[]).append(index)
            nodes.append({"name":name})
            ids[name]=index
            parent=name

    chain("hips",["spine","chest","upperChest","neck","head"])
    for side in ("left","right"):
        chain("upperChest",[side+k for k in ("Shoulder","UpperArm","LowerArm","Hand")])
        chain("hips",[side+k for k in ("UpperLeg","LowerLeg","Foot","Toes")])
        for name in ("Index","Middle","Ring","Little"):
            chain(side+"Hand",[side+name+k for k in ("Proximal","Intermediate","Distal")])
        chain(side+"Hand",[side+"Thumb"+k for k in ("Metacarpal","Proximal","Distal")])
    humanoid={"humanBones":{name:{"node":i} for name,i in ids.items()}}
    chain("hips",[f"Tail{i:02d}" for i in range(len(TAIL))])
    assert set(ids)==set(pos)
    ext={"VRMC_vrm":{"specVersion":"1.0","meta":meta,"humanoid":humanoid,
         "firstPerson":{"meshAnnotations":[]},"expressions":{"preset":{},"custom":{}},"lookAt":gaze}}
    origins=np.array([pos[n["name"]] for n in nodes],float)
    parent={j:i for i,n in enumerate(nodes) for j in n.get("children",())}
    for i,n in enumerate(nodes):
        n["translation"]=np.round((origins[i]-(origins[parent[i]] if i else 0))*.001,8).tolist()
    colliders=[{"node":ids[key],"shape":{"sphere":{"radius":r,"offset":[0,0,0]}}}
               for key,r in [("hips",.132),("spine",.14),("chest",.145)]]
    for s,key in [(1,"left"),(-1,"right")]:
        colliders.append({"node":ids[key+"UpperLeg"],"shape":{"capsule":{
            "radius":.15,"offset":[s*.012,-.054,0],"tail":[s*.046,-.28,.05]}}})
    chain=[{"node":ids[f"Tail{i:02d}"],"stiffness":3.7-.25*i,"dragForce":.57,
            "gravityPower":.016,"gravityDir":[0,-1,0],"hitRadius":[.04,.07,.096,.12,.12,.09,.035][i]}
           for i in range(len(TAIL))]
    ext["VRMC_springBone"]={"specVersion":"1.0","colliders":colliders,
        "colliderGroups":[{"name":"Torso","colliders":list(range(len(colliders)))}],
        "springs":[{"name":"Brush","joints":chain,"colliderGroups":[0]}]}
    return nodes,ext,ids,origins


def normal_delta(patch,key,offset):
    # Secondary bends are additive in VRM. Measure their change in normal
    # on the pose they deform, which also keeps the MToon silhouette stable.
    source=getattr(patch,"normal_origins",{}).get(key,patch.p)
    before=patch.n if source is patch.p else patch.normals(source)
    return patch.normals(source+offset)-before


class Dog:
    def __init__(self):
        nodes,ext,self.bones,origins=skeleton()
        self.avatar=ext["VRMC_vrm"]
        self.doc={
            "asset":{"version":"2.0","generator":"Husky Live / Gray Dog"},
            "scene":0,"scenes":[{"nodes":[0]}],"nodes":nodes,
            "extensionsUsed":[*ext,"VRMC_materials_mtoon"],"extensions":ext,
            "meshes":[],"materials":[],"textures":[],"images":[],
            "samplers":[{"magFilter":9729,"minFilter":9987,"wrapS":33071,"wrapT":33071}],
            "bufferViews":[],"accessors":[]
        }
        self.blob=bytearray()
        self.groups={}
        self.maps={}
        self.patches=[]
        self.aliases=[]
        ibm=np.tile(np.eye(4),(len(nodes),1,1))
        ibm[:,3,:3]=-origins*.001
        self.doc["skins"]=[{"name":"Gray Dog","joints":list(range(len(nodes))),"skeleton":0,
                           "inverseBindMatrices":self.access(ibm.reshape(-1,16),target=None)}]

    def append(self,group,entry):
        rows=self.doc[group]
        rows.append(entry)
        return len(rows)-1

    def buffer(self,data,target=None):
        self.blob.extend(bytes(-len(self.blob)%4))
        view={"buffer":0,"byteOffset":len(self.blob),"byteLength":len(data)}
        if target:view["target"]=target
        self.blob.extend(data)
        return self.append("bufferViews",view)

    def access(self,values,kind="<f4",target=34962,normalized=False,bounds=False):
        a=np.asarray(values,dtype=kind)
        assert np.isfinite(a).all()
        n=a.shape[1] if a.ndim>1 else 1
        attr={"bufferView":self.buffer(a.tobytes(),target),"count":len(a),
              "componentType":{"u1":5121,"<u2":5123,"<u4":5125,"<f4":5126}[kind],
              "type":{1:"SCALAR",2:"VEC2",3:"VEC3",4:"VEC4",16:"MAT4"}[n]}
        if normalized:attr["normalized"]=True
        if bounds:attr.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        return self.append("accessors",attr)

    def texture(self,name,image):
        out=BytesIO()
        Image.fromarray(np.uint8(np.clip(np.rint(image),0,255))).save(out,"PNG",compress_level=9)
        index=self.append("images",{"name":name,"mimeType":"image/png","bufferView":self.buffer(out.getvalue())})
        return self.append("textures",{"sampler":0,"source":index})

    def material(self,name,color,width=0,shade=1,image=None):
        factor=linear(color)
        toon={"specVersion":"1.0","shadeColorFactor":(factor*shade).tolist(),
              "shadingShiftFactor":.15,"shadingToonyFactor":.95,"giEqualizationFactor":.95}
        if width>0:
            toon.update(outlineWidthMode="worldCoordinates",outlineWidthFactor=width*.001,
                        outlineColorFactor=linear(INK).tolist(),outlineLightingMixFactor=0)
        pbr={"baseColorFactor":[*factor.tolist(),1],"metallicFactor":0,"roughnessFactor":1}
        if image is not None:
            tex=self.texture(name,image)
            pbr["baseColorTexture"]={"index":tex}
            toon["shadeMultiplyTexture"]={"index":tex}
        self.maps[name]=self.append("materials",{"name":name,"pbrMetallicRoughness":pbr,
                                     "extensions":{"VRMC_materials_mtoon":toon}})
        return name

    def panel(self,patch,paint,size,bones,group="Markings",ink=True,targets=None,pressure=None,width=6.9):
        w,h=size
        u,v=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h))
        # The green channel scales MToon outline width. It carries no colour
        # and is ignored in normal glTF viewers or when outlines are off.
        if pressure is not None:
            if group not in self.maps:
                col=paint(u.ravel(),v.ravel()).reshape(h,w,3)
                self.material(group,[255]*3,width,image=col)
                # A precomputed array uses one texel per grid vertex. It
                # need not match the much denser painted colour panel.
                strength=pressure(u.ravel(),v.ravel()).reshape(h,w) if callable(pressure) else pressure
                tex=self.texture(group+" width",np.repeat(strength[:,:,None]*255,3,axis=2))
                mat=self.doc["materials"][self.maps[group]]
                mat["extensions"]["VRMC_materials_mtoon"]["outlineWidthMultiplyTexture"]={"index":tex}
            self.add(group,group,patch,bones,targets)
            return
        col=paint(u.ravel(),v.ravel()).reshape(h,w,3)
        shared=next((g for g,c in self.patches if np.array_equal(c,col)),None)
        if shared is None:self.patches.append((patch,col))
        else:self.aliases.append((patch,shared))
        style="Enamel" if bones=="head" else "Jacket"
        self.add(group,style if ink else "Inlay",patch,bones,targets)

    def atlas(self):
        # Shared atlas with a gutter against cross-panel filtering.
        size=2048
        canvas=np.zeros((size,size,3),dtype=np.uint8)
        x=y=next_y=0
        for patch,c in sorted(self.patches,key=lambda item:-item[1].shape[0]):
            h,w=c.shape[:2]
            if x+w+12>size:
                x,y=0,next_y
            assert y+h+12<=size
            canvas[y:y+h+12,x:x+w+12]=np.pad(np.rint(c),((6,6),(6,6),(0,0)),mode='edge')
            patch.uv=(patch.uv*[w-1,h-1]+[x+6.5,y+6.5])/size
            x+=w+12
            next_y=max(next_y,y+h+12)
        for clone,original in self.aliases:
            clone.uv=original.uv.copy()
        self.material("Enamel",[255]*3,6.72,image=canvas)
        from copy import deepcopy
        coat=deepcopy(self.doc["materials"][-1])
        coat["name"]="Jacket"
        coat["extensions"]["VRMC_materials_mtoon"]["outlineWidthFactor"]=.00945
        self.maps["Jacket"]=self.append("materials",coat)
        plain=deepcopy(coat)
        plain["name"]="Inlay"
        tint=plain["extensions"]["VRMC_materials_mtoon"]
        for key in list(tint):
            if key.startswith('outline'):del tint[key]
        self.maps["Inlay"]=self.append("materials",plain)

    def add(self,name,material,patch,bones="head",targets=None):
        targets=targets or {}
        if isinstance(bones,str):bones={bones:1.}
        head=set(bones)=={"head"}
        key=(name,material,head,tuple(targets))
        self.groups.setdefault(key,[]).append((patch,bones,targets))

    def weight(self,bind,count):
        w=np.stack([np.broadcast_to(v,count) for v in bind.values()],axis=1)
        assert np.all(w>=-1e-6) and np.allclose(w.sum(1),1)
        order=np.argsort(-w,axis=1)[:,:4]
        idx=np.array([self.bones[k] for k in bind])[order]
        values=np.rint(np.take_along_axis(w,order,axis=1)*255).astype(int)
        values[:,0]+=255-values.sum(1)
        assert np.all((values>=0)&(values<=255))
        idx[values==0]=0
        pad=((0,0),(0,4-order.shape[1]))
        return np.pad(idx,pad),np.pad(values,pad)

    def controls(self,node,part,key,index):
        vowels={"aa":1,"ih":.29,"ee":.53,"oh":.88,"ou":.48}
        # Lift and protrusion own the jaw during their part of the stroke.
        # VRM blends out the vowel contribution by the same weight.
        opening={**vowels,"tongueLift":.82,"tongueOut":1}
        hinge={**opening,"tongueDown":.11,"tongueCurlDown":.11}
        # The tongue has its own absolute lift and out targets. Only the
        # lower jaw and mouth floor follow the extra downward rotation.
        amount={"Jaw":hinge,"Mouth":hinge,"Teeth":opening,"Tongue":vowels}
        mapping={"open":amount.get(part,vowels),
                 "pucker":{"ou":1,"oh":.61,"pucker":1},
                 "wide":{"ee":1,"ih":.61},
                 "blinkLeft":{"blinkLeft":1,"blink":1},"blinkRight":{"blinkRight":1,"blink":1}}
        expressions=self.avatar["expressions"]
        for target,value in mapping.get(key,{key:1}).items():
            custom=target.startswith("tongue") or target=="pucker"
            table=expressions["custom" if custom else "preset"]
            expr=table.setdefault(target,{"morphTargetBinds":[]})
            if target in ("tongueLift","tongueOut"):
                expr["overrideMouth"]="blend"
            expr["morphTargetBinds"].append({"node":node,"index":index,"weight":value})

    def emit(self,group,items):
        name,material,head,keys=group
        idx=self.maps[material]
        offsets=0
        tri=[]
        for patch,_,_ in items:
            tri.append(patch.tris+offsets)
            offsets+=len(patch.p)
        pos=np.concatenate([g.p for g,_,_ in items])*.001
        normals=np.concatenate([g.n for g,_,_ in items])
        assert np.allclose(np.linalg.norm(normals,axis=1),1,atol=1e-5),name
        j,w=zip(*(self.weight(b,len(g.p)) for g,b,_ in items))
        attr={"POSITION":self.access(pos,bounds=True),"NORMAL":self.access(normals),
              "JOINTS_0":self.access(np.vstack(j),"u1"),"WEIGHTS_0":self.access(np.vstack(w),"u1",normalized=True)}
        if "baseColorTexture" in self.doc['materials'][idx]['pbrMetallicRoughness']:
            uv=np.concatenate([p.uv for p,_,_ in items])
            assert np.all((uv>=0)&(uv<=1))
            attr["TEXCOORD_0"]=self.access(np.rint(uv*65535),"<u2",normalized=True)
        indices=self.access(np.ravel(tri) if len(tri)==1 else np.vstack(tri).ravel(),"<u2" if offsets<65536 else "<u4",34963)
        prim={"material":idx,"attributes":attr,"indices":indices}
        mesh={"name":name,"primitives":[prim]}
        node=self.append("nodes",{"name":name,"mesh":self.append("meshes",mesh),"skin":0})
        self.doc["scenes"][0]["nodes"].append(node)
        self.avatar["firstPerson"]["meshAnnotations"].append({"node":node,"type":"thirdPersonOnly" if head else "both"})
        if keys:
            mesh.update(weights=[0]*len(keys),extras={"targetNames":keys})
            prim["targets"]=[]
            for i,k in enumerate(keys):
                delta=np.concatenate([t[k] for g,b,t in items])
                dn=np.concatenate([normal_delta(g,k,t[k]) for g,b,t in items])
                target={"POSITION":self.access(delta*.001,bounds=True)}
                if np.abs(dn).max()>.00001:target["NORMAL"]=self.access(dn)
                prim["targets"].append(target)
                self.controls(node,name,k,i)

    def save(self,dst):
        self.atlas()
        for k,parts in self.groups.items():self.emit(k,parts)
        self.blob.extend(bytes(-len(self.blob)%4))
        self.doc["buffers"]=[{"byteLength":len(self.blob)}]
        raw=json.dumps(self.doc,ensure_ascii=False,separators=(",",":")).encode()
        raw+=b" "*(-len(raw)%4)
        with dst.open("wb") as f:
            f.write(struct.pack("<4sIII4s",b"glTF",2,28+len(raw)+len(self.blob),len(raw),b"JSON"))
            f.write(raw)
            f.write(struct.pack("<I4s",len(self.blob),b"BIN\0"))
            f.write(self.blob)
        print(f"{dst.name} · {dst.stat().st_size/1e6:.2f} MB · {len(self.doc['meshes'])} meshes")

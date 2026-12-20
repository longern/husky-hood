from avatar import *
import grain
import jaw
import tongue
import posture
matmap=makeall()
def build(ver):
 rotate=np.array([-1,1,-1]) if ver==0 else np.ones(3)
 buf=bytearray()
 D={'asset':{'version':'2.0','generator':'S18 Live • custom fit 1.0'},'scene':0,'scenes':[{'nodes':[0]}],
    'nodes':[],'meshes':[],'skins':[],'bufferViews':[],'accessors':[],'images':[],'materials':[],'textures':[],
    'samplers':[{'wrapS':33071,'wrapT':33071,'magFilter':9729,'minFilter':9987}]}
 def push(array,target=None):
  while len(buf)%4:buf.append(0)
  d={'buffer':0,'byteOffset':len(buf),'byteLength':len(array)}
  if target:d['target']=target
  buf.extend(array);D['bufferViews'].append(d)
  return len(D['bufferViews'])-1
 def acc(a,typ='VEC3',dtype='f',bounds=False,target=34962):
  ar=np.ascontiguousarray(a,dtype={'f':'<f4','u':'<u2','b':'u1'}[dtype])
  assert np.isfinite(ar).all()
  if dtype=='u':assert np.max(a)<65535
  d={'bufferView':push(ar.tobytes(),target),'type':typ,'componentType':{'f':5126,'u':5123,'b':5121}[dtype],'count':len(ar)}
  if bounds:
   d.update(min=ar.min(0).tolist(),max=ar.max(0).tolist())
  D['accessors'].append(d)
  return len(D['accessors'])-1
 def morph(delta,position=False):
  # Sparse float deltas keep local jaw controls and the high resolution
  # hood inexpensive. Blender's temporary import GLB uses dense arrays.
  ar=np.ascontiguousarray(delta*rotate,dtype='<f4')
  assert np.isfinite(ar).all()
  ids=np.flatnonzero(np.any(ar!=0,axis=1))
  if ver==2 or not len(ids) or len(ids)*14>=len(ar)*12:
   return acc(ar,bounds=position)
  assert len(ar)<65536
  sp=dict(count=len(ids), indices=dict(bufferView=push(ids.astype('<u2').tobytes()),componentType=5123),
          values=dict(bufferView=push(ar[ids].tobytes())))
  item=dict(componentType=5126,type='VEC3',count=len(ar),sparse=sp)
  if position:item.update(min=ar.min(0).tolist(),max=ar.max(0).tolist())
  D['accessors'].append(item)
  return len(D['accessors'])-1
 ib=[];humanoid={}
 rest=dict(zip(names,align_landmarks(np.array([p for _,p in bones.values()]))))
 for joint in ("spine","chest","upperChest","neck","head"):
  rest[joint][2]+=posture.forward(rest[joint][1])
 for i,(name,(p,pos)) in enumerate(bones.items()):
  pos=rest[name]
  d={'name':name,'translation':((pos-(rest[p] if p else 0))*rotate*.001).tolist()}
  if p:D['nodes'][names.index(p)].setdefault('children',[]).append(i)
  D['nodes'].append(d)
  m=np.eye(4);m[3,:3]=-pos*.001*rotate;ib.append(m)
  if not name.startswith('Tail'):
   if ver==1:name=name.replace('ThumbProximal','ThumbMetacarpal').replace('ThumbIntermediate','ThumbProximal')
   humanoid[name]={'node':i}
 D['skins'].append({'name':'S18 Rig','inverseBindMatrices':acc(ib,'MAT4',target=None),'joints':list(range(len(names))),'skeleton':0})
 # The small normal texture is shared by all rubber parts. Use a
 # repeating sampler, leaving paint and iris artwork clamp-to-edge.
 D['samplers'].append(dict(D['samplers'][0],wrapS=10497,wrapT=10497))
 D['images'].append({'name':'Satin grain','bufferView':push(grain.texture()),'mimeType':'image/png'})
 D['textures'].append({'sampler':1,'source':0})
 props=[]
 for name,(image,rough,col) in matmap.items():
  p={'baseColorFactor':col+[1.],'roughnessFactor':rough,'metallicFactor':0}
  tp={}
  if image:
   tex=len(D['textures'])
   D['images'].append({'name':name,'bufferView':push(Path(image).read_bytes()),'mimeType':'image/png'})
   D['textures'].append({'sampler':0,'source':tex})
   p['baseColorTexture']={'index':tex};tp['_MainTex']=tex
  D['materials'].append({'name':name,'pbrMetallicRoughness':p,'doubleSided':False})
  if name in ('Bicolor','Hood'):
   D['materials'][-1]['normalTexture']={'index':0,'texCoord':1,'scale':.135 if name=='Bicolor' else .094}
  props.append({'name':name,'shader':'VRM_USE_GLTFSHADER','renderQueue':-1,'floatProperties':{},'vectorProperties':{},'textureProperties':{},'keywordMap':{},'tagMap':{}})
 targets={};anno=[];anno1=[]
 for mi,(name,v,f,n,mat,uv,j,w,keys) in enumerate(parts):
  node=len(D['nodes']);D['nodes'].append({'name':name,'mesh':mi,'skin':0});D['scenes'][0]['nodes'].append(node)
  if ver==2 and name=='Lower teeth':
   pivot=fit_hood(jaw.HINGE+[0,H,0])
   pivot[2]+=posture.forward(pivot[1])
   D['nodes'][node]['extras']={'jawHinge':(pivot*.001).tolist()}
  ann='thirdPersonOnly' if name in ['Eyes','Eyelids','Hood','Mouth','ZipTop'] or mat in ('Enamel','Oral') else 'both'
  anno1.append({'node':node,'type':ann})
  anno.append({'mesh':mi,'firstPersonFlag':ann[0].upper()+ann[1:]})
  if name=='Suit':
   idx,f,grainUV=grain.unwrap(v,f)
   v,n,uv,j,w=[a[idx] for a in (v,n,uv,j,w)]
  elif name=='Tail':
   grainUV=np.c_[np.tile(np.arange(24)/24,60)*6,np.repeat(np.arange(60)/59,24)*14]
  elif name=='Hood':
   grainUV=uv*17
  if name in ('Suit','Paw pads'):
   v,n=align_landmarks(v,n)
  elif name not in ("Tail","Outsole"):
   v,n=posture.fit_accessory(v,n)
  attrs={'POSITION':acc(v*.001*rotate,bounds=True),'NORMAL':acc(n*rotate),'TEXCOORD_0':acc(uv,'VEC2'),'JOINTS_0':acc(j,'VEC4','b'),'WEIGHTS_0':acc(w,'VEC4')}
  if mat in ('Bicolor','Hood'):
   attrs['TEXCOORD_1']=acc(grainUV,'VEC2')
   attrs['TANGENT']=acc(grain.tangents(v*rotate,f,n*rotate,grainUV),'VEC4')
  tri={'attributes':attrs,'indices':acc(f.ravel(),'SCALAR','u',target=34963),'material':list(matmap).index(mat)}
  mesh={'name':name,'primitives':[tri]}
  if name=='Tongue' and ver!=2:
   keys={**keys,**tongue.shapes(v,v+keys['open'])}
  if keys:
   mesh.update(weights=[0.]*len(keys),extras={'targetNames':list(keys)})
   tri['targets']=[]
   turns=jaw.normal_motion(name,v,f,n,keys) if 'open' in keys and ver!=2 else {}
   if name=='Tongue' and ver!=2:turns.update(tongue.normal_changes(v,f,keys))
   for ii,(key,delta) in enumerate(keys.items()):
    targets.setdefault(key,[]).append((mi,node,ii))
    change={'POSITION':morph(delta*.001,True) if 'open' in keys else acc(delta*rotate*.001,bounds=True)}
    if key in turns:change['NORMAL']=morph(turns[key])
    tri['targets'].append(change)
  D['meshes'].append(mesh)
 expressions={
  'lookLeft':{'lookLeft':1},'lookRight':{'lookRight':1},'lookUp':{'lookUp':1},'lookDown':{'lookDown':1},
  'aa':jaw.weights(1),'ih':{**jaw.weights(.26),'wide':1},'ou':{**jaw.weights(.46),'round':1},
  'ee':{**jaw.weights(.53),'wide':.85},'oh':{**jaw.weights(.86),'round':.78},
  'blink':{'blinkLeft':1,'blinkRight':1},'blinkLeft':{'blinkLeft':1},'blinkRight':{'blinkRight':1},
  'happy':{'joy':1,'browsUp':.24,'wide':.24},'angry':{'frown':1},'sad':{'frown':.5,'browsUp':.64},
  'relaxed':{'joy':.55,'blinkLeft':.29,'blinkRight':.29},'surprised':{'browsUp':1},
  'pucker':{'round':1}}
 mp={'lookLeft':'lookleft','lookRight':'lookright','lookUp':'lookup','lookDown':'lookdown','aa':'a','ih':'i','ou':'u','ee':'e','oh':'o','happy':'joy','relaxed':'fun','sad':'sorrow','blinkLeft':'blink_l','blinkRight':'blink_r','surprised':'unknown','pucker':'unknown'}
 if ver!=2:
  for key in tongue.CHANNELS:
   expressions[key]={key:1}
   mp[key]='unknown'
 groups=[];preset={}
 for k,values in expressions.items():
  old=[];new=[]
  for key,a in values.items():
   for m,node,ii in targets[key]:
    old.append({'mesh':m,'index':ii,'weight':a*100})
    new.append({'node':node,'index':ii,'weight':a})
  kind=mp.get(k,k)
  groups.append({'presetName':kind,'name':(k if kind=='unknown' else kind),'binds':old,'materialValues':[],'isBinary':False})
  preset[k]={'morphTargetBinds':new,'isBinary':False}
 metaTitle='S18 Husky • Live'
 if ver==0:
  meta={'title':metaTitle,'version':'1.0','author':'longern','allowedUserName':'OnlyAuthor','violentUssageName':'Disallow','sexualUssageName':'Disallow','commercialUssageName':'Allow','licenseName':'Other'}
  fp={'firstPersonBone':names.index('head'),'firstPersonBoneOffset':{'x':0,'y':.085,'z':.095},'meshAnnotations':anno,'lookAtTypeName':'BlendShape'}
  for key in ['HorizontalInner','HorizontalOuter','VerticalDown','VerticalUp']:
   fp['lookAt'+key]={'curve':[0,0,0,1,1,1,1,0],'xRange':40,'yRange':1}
  vr={'specVersion':'0.0','exporterVersion':'S18','meta':meta,
      'humanoid':{'humanBones':[dict(bone=k,**n,useDefaultValues=True) for k,n in humanoid.items()],'armStretch':.05,'legStretch':.05,'upperArmTwist':.5,'lowerArmTwist':.5,'upperLegTwist':.5,'lowerLegTwist':.5,'feetSpacing':0.,'hasTranslationDoF':False},
      'firstPerson':fp,'blendShapeMaster':{'blendShapeGroups':groups},'materialProperties':props,
      'secondaryAnimation':{'boneGroups':[{'comment':'Tail','stiffiness':1.65,'gravityPower':.025,'gravityDir':{'x':0,'y':-1,'z':0},'dragForce':.49,'center':-1,'hitRadius':.015,'bones':[names.index('Tail00')],'colliderGroups':[]}],'colliderGroups':[]}}
  D['extensions']={'VRM':vr}
 if ver==1:
  meta={'name':metaTitle,'version':'1.0','authors':['longern'],'licenseUrl':'https://vrm.dev/licenses/1.0/','avatarPermission':'onlyAuthor','commercialUsage':'personalProfit','allowRedistribution':False,'modification':'allowModification'}
  custom={key:preset.pop(key) for key in ('pucker',*tongue.CHANNELS)}
  vr={'specVersion':'1.0','meta':meta,'humanoid':{'humanBones':humanoid},'firstPerson':{'meshAnnotations':anno1},'expressions':{'preset':preset,'custom':custom}}
  vr['lookAt']={'type':'expression','offsetFromHeadBone':[0,.085,.095],**{'rangeMap'+z:{'inputMaxValue':40,'outputScale':1} for z in ('HorizontalInner','HorizontalOuter','VerticalDown','VerticalUp')}}
  joints=[{'node':names.index('Tail%02d'%i),'hitRadius':.015,'stiffness':1.65,'gravityPower':.025,'gravityDir':[0,-1,0],'dragForce':.49} for i in range(7)]
  D['extensions']={'VRMC_vrm':vr,'VRMC_springBone':{'specVersion':'1.0','springs':[{'name':'Sickle','joints':joints}]}}
 if ver in [0,1]:D['extensionsUsed']=list(D['extensions'])
 while len(buf)%4:buf.append(0)
 D['buffers']=[{'byteLength':len(buf)}]
 js=json.dumps(D,separators=(',',':'),ensure_ascii=False).encode()
 js+=b' '*(-len(js)%4)
 raw=struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf
 file=['S18-Live.base','S18-Live-1.0.base','S18-Live.glb'][ver]
 Path(file).write_bytes(raw)
 print(file,'MB',len(raw)/1e6,'verts',sum(D['accessors'][m['primitives'][0]['attributes']['POSITION']]['count'] for m in D['meshes']),'triangles',sum(len(i[2]) for i in parts))
if __name__=='__main__':
 for ver in (0,1,2):build(ver)

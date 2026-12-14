import struct,json
from pathlib import Path
def read(name):
 b=Path('docs/'+name+'.glb').read_bytes()
 n=struct.unpack_from('<I',b,12)[0]
 return json.loads(b[20:20+n]),b[28+n:]
a,b=read('Husky')
c,d=read('AM-056-tinted')
print(c.keys(),c['meshes'][0])
for n in c['nodes']:
 if 'mesh' in n:n['mesh']+=len(a['meshes'])
 if 'children' in n:n['children']=[x+len(a['nodes']) for x in n['children']]
for m in c['meshes']:
 m['name']='AM-056'
 for p in m['primitives']:
  p['indices']+=len(a['accessors'])
  for k in p['attributes']:p['attributes'][k]+=len(a['accessors'])
  if 'material' in p:p['material']+=len(a['materials'])
for s in c['accessors']:s['bufferView']+=len(a['bufferViews'])
for s in c['bufferViews']:s['byteOffset']=s.get('byteOffset',0)+len(b)
a['scenes'][0]['nodes'].extend(i+len(a['nodes']) for i in c['scenes'][0]['nodes'])
for k in ['nodes','meshes','accessors','bufferViews','materials']:a[k].extend(c.get(k,[]))
b+=d
a['buffers'][0]['byteLength']=len(b)
j=json.dumps(a,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
out=struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(b),len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\x00')+b
Path('build/Husky-AM056.glb').write_bytes(out)

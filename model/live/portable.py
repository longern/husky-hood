"""Publish the S18 garment as standard glTF PBR and VRM 1.0 expression bindings."""
import io
from PIL import Image


def prepare(doc, data):
    index, garment = next((i,m) for i,m in enumerate(doc['meshes']) if m['name'] == 'Suit')
    names = garment['extras']['targetNames']
    node = next(i for i, n in enumerate(doc['nodes']) if n.get('mesh') == index)
    expressions = doc['extensions']['VRMC_vrm']['expressions']['custom']
    # Keep the static muscle contour at its authored default. Exposing it
    # through the expression mixer would zero it on each expression reset.
    for name in list(expressions):
        if name.startswith('s18_'):
            del expressions[name]
    for i, name in enumerate(names):
        if name != 'ArmContours':
            expressions['s18_' + name] = dict(isBinary=False,
                morphTargetBinds=[dict(node=node, index=i, weight=1)])
    # One pressure channel moves both the glove and the attached pad.
    for j, mesh in enumerate(doc['meshes']):
        if mesh['name'] == 'Paw pads':
            pad_node = next(k for k,n in enumerate(doc['nodes']) if n.get('mesh') == j)
            for i, name in enumerate(mesh.get('extras',{}).get('targetNames',[])):
                if name.endswith('PalmPress'):
                    expressions['s18_'+name]['morphTargetBinds'].append(dict(node=pad_node,index=i,weight=1))

    materials = {m['name']: m for m in doc['materials']}
    suit = materials['Bicolor']
    if 'occlusionTexture' in suit:
        return data
    # UV0.x addresses pigment, UV0.y addresses ambient visibility. Move
    # the old studio shader's two lookups into regular, embedded PNGs.
    for mat in (materials['Hood'], suit):
        mat['pbrMetallicRoughness']['baseColorFactor'] = [.85, .85, .85, 1.]
    pbr = suit['pbrMetallicRoughness']
    pbr['roughnessFactor'] = .31
    texture = doc['textures'][pbr['baseColorTexture']['index']]
    image = doc['images'][texture['source']]
    view = doc['bufferViews'][image['bufferView']]
    start = view['byteOffset']
    palette = Image.open(io.BytesIO(data[start:start + view['byteLength']]))
    pigment = palette.crop((0, palette.height-1, palette.width, palette.height))
    ao = Image.new('RGB', (1, 64))
    ao.putdata([(round(255*(.045+.955*(y/63)**1.7)),)*3 for y in range(64)])

    def png(img):
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        return buf.getvalue()

    # Keep the texture data before the replaceable flexBake block so a
    # second offline bake cannot remove it or change any accessor indices.
    rgb, occlusion = png(pigment), png(ao)
    def aligned(n):
        return (n+3) & ~3
    end = start + aligned(view['byteLength'])
    payload = rgb.ljust(aligned(len(rgb)), b'\0') + occlusion.ljust(aligned(len(occlusion)), b'\0')
    delta = start + len(payload) - end
    for other in doc['bufferViews']:
        if other.get('byteOffset', 0) >= end:
            other['byteOffset'] += delta
    view['byteLength'] = len(rgb)
    block = garment['extras']['flexBake']
    at = block['views']
    doc['bufferViews'].insert(at, dict(buffer=0, byteOffset=start+aligned(len(rgb)), byteLength=len(occlusion)))
    for acc in doc['accessors']:
        if 'sparse' not in acc:
            continue
        for key in ('indices','values'):
            if acc['sparse'][key]['bufferView'] >= at:
                acc['sparse'][key]['bufferView'] += 1
    block['views'] += 1
    block['bytes'] += delta
    suit['occlusionTexture'] = {'index': len(doc['textures'])}
    doc['textures'].append(dict(sampler=texture['sampler'], source=len(doc['images'])))
    doc['images'].append(dict(name='Suit AO', mimeType='image/png', bufferView=at))
    return data[:start] + payload + data[end:]

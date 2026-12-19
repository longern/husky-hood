"""Make the four-print A4 cutting sheet from the same PVC colors used on the web."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
import os
import subprocess

import numpy as np
from PIL import Image
from scipy.spatial import Delaunay
from eye_print import insert_data
from eye_sheet import develop

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
WORK = ROOT / 'build' / 'pvc'
NAMES = ('原版', '亲和', '清朗', '锐利')


def artwork():
    pos, count, rgba = insert_data(DOCS / 'Husky-EyeMesh-S18.glb')
    uv = develop(pos[:count].astype(float)*1000)
    rim = uv[-554:]
    holes = uv[:647*20].reshape(647, 20, 2).mean(1)
    w, h = np.ptp(rim, axis=0)
    assert np.allclose([w, h], [36.719, 23.898], atol=.001)
    mid = (rim.min(0)+rim.max(0)) / 2
    # The actual holes are in the stock. Interpolate across them for continuous
    # print artwork so registration errors cannot print artificial dark dots.
    width = 800
    height = round(width*h/w)
    y, x = np.mgrid[:height, :width]
    pt = np.c_[w*((x.ravel()+.5)/width-.5), h*(.5-(y.ravel()+.5)/height)] + mid
    tri = Delaunay(uv)
    cell = tri.find_simplex(pt)
    transform = tri.transform[cell]
    weights = np.einsum('nij,nj->ni', transform[:, :2], pt-transform[:, 2])
    weights = np.c_[weights, 1-weights.sum(1)]
    weights[cell < 0] = 0
    samples = tri.simplices[cell]
    base = np.stack([rgba[s:s+count, :3] for s in (0, len(pos)//2)])
    inks = np.fromfile(DOCS/'Eye-Prints-S18.bin', 'u1').reshape(3, 2, count, 3)
    images = {}
    for i, pair in enumerate([base, *inks]):
        for side, colors in zip((1, -1), pair):
            rgb = np.einsum('nij,ni->nj', colors[samples], weights) / 255
            rgb = np.where(rgb < .0031308, 12.92*rgb, 1.055*np.maximum(rgb,0)**(1/2.4)-.055)
            rgb[cell < 0] = 1
            buf = BytesIO()
            pixels = np.rint(255*rgb).clip(0,255).astype('u1').reshape(height,width,3)
            Image.fromarray(pixels[:, ::side]).save(buf, format='PNG')
            images[i, side] = b64encode(buf.getvalue()).decode()
    return w, h, rim-mid, holes-mid, images


def sheet():
    w, h, rim, holes, images = artwork()
    ink, muted, accent = '#182e43', '#4d6273', '#006f69'
    lines = ['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="210mm" height="297mm" viewBox="0 0 210 297" font-family="Noto Sans CJK SC">']
    add = lines.append
    def text(x, y, s, size=3.3, color=ink, weight=400, align='start'):
        add(f'<text x="{x}" y="{y}" fill="{color}" text-anchor="{align}" font-weight="{weight}" font-size="{size}">{s}</text>')
    def line(x, y, xx, yy, color='#c4ced2', width=.2):
        add(f'<path d="M{x} {y}L{xx} {yy}" stroke="{color}" stroke-width="{width}"/>')
    add('<defs>')
    for side in (-1,1):
        path = 'M' + 'L'.join(f'{side*x:.5f} {-y:.5f}' for x,y in rim) + 'Z'
        add(f'<path id="edge{side}" d="{path}"/><clipPath id="clip{side}"><path d="{path}"/></clipPath>')
        for i in range(4):
            add(f'<image id="img{i}_{side}" x="{-w/2}" y="{-h/2}" width="{w}" height="{h}" preserveAspectRatio="none" xlink:href="data:image/png;base64,{images[i,side]}"/>')
    add('</defs>')
    def eye(i, side, x, y, scale=1):
        add(f'<g transform="translate({x},{y}) scale({scale})"><g clip-path="url(#clip{side})">')
        add(f'<use xlink:href="#img{i}_{side}"/>')
        if scale > 1:
            for u,v in holes:
                add(f'<circle cx="{side*u:.5f}" cy="{-v:.5f}" r=".25" fill="#182937" opacity=".86"/>')
        add(f'</g><use xlink:href="#edge{side}" fill="none" stroke="{ink}" stroke-width=".09"/></g>')
    text(13,14,'S18     /     单片式 PVC 眼片',3.7,accent,700)
    text(197,14,'A4    /    毫米    /    100% 打印',3.4,muted,400,'end')
    text(13,26,'四款眼片纸样',7.7,ink,700)
    text(13,34,'左右以佩戴者为准。每眼一整片，暖白眼周、眼线和虹膜共用同一孔阵。',3.5,muted)
    line(13,39,197,39)
    text(13,46,'原版孔阵示意',4,ink,700)
    text(197,46,'放大 1.6 倍，仅用于核对孔位',3.1,muted,400,'end')
    for side,x in [(-1,61),(1,149)]:
        eye(0,side,x,69,1.6)
    text(105,70,'鼻侧',3.1,muted,400,'middle')
    text(105,95,'每眼 647 孔   /   孔径 0.50   /   中心距 1.00   /   60° 错排   /   厚度 0.45',3.25,accent,700,'middle')
    line(13,100,197,100)
    text(13,109,'实尺裁剪  1∶1',4.1,ink,700)
    text(76,109,'右眼 · 橙棕',3.45,ink,700,'middle')
    text(134,109,'左眼 · 冰蓝',3.45,ink,700,'middle')
    text(197,109,'↑ 上方',3.45,accent,700,'end')
    for i,name in enumerate(NAMES):
        y = 125+30*i
        text(14,y+1.5,f'0{i+1}    {name}',4.0,ink,700)
        eye(i,-1,76,y)
        eye(i,1,134,y)
        text(105,y+1,'鼻侧',2.9,muted,400,'middle')
        line(161,y-7,161,y+7,accent,.28)
        text(165,y+1,'弯曲轴向',3.1,muted)
    line(13,233,63,233,ink,.28)
    for i in range(51):
        line(13+i,233,13+i,233-(2.8 if i%10==0 else 1.6 if i%5==0 else 1),ink,.15)
    text(38,238.5,'校准线 50 mm',3.0,ink,700,'middle')
    text(74,235,'关闭“适应页面”。量准 50 mm 后再按外轮廓裁切。',3.34,muted)
    line(13,243,197,243)
    text(13,251,'试弯和装配',4,ink,700)
    text(13,258,'展开约 36.72 × 23.90 mm。印花朝外，沿左右方向弯曲，内半径 29.07 mm。',3.35)
    text(13,265,'裁剪区不印孔点。成品冲孔片需核对孔位，避免油墨堵孔。安装印花瞳距为 72.74 mm。',3.35)
    text(13,272,'眼片周边与外壳有约 0.6–1.3 mm 间隙，需另做内侧固定。纸样不含安装结构和胶层。',3.35)
    text(13,283,'仅供假人试装。纸样不透视，头套口鼻封闭，须另验通风、视野和眨眼净空。',3.35,accent,700)
    add('</svg>')
    WORK.mkdir(parents=True, exist_ok=True)
    svg = WORK / 'S18-eyes.svg'
    svg.write_text(''.join(lines), encoding='utf8')
    subprocess.run(['inkscape', str(svg), '--export-filename='+str(DOCS/'Husky-S18-PVC.pdf')],
                   check=True, env={**os.environ,'XDG_CONFIG_HOME':str(WORK/'config'),'XDG_CACHE_HOME':str(WORK/'cache')})


if __name__ == '__main__':
    sheet()

# 헤어 마스크 생성 v2: 삼각형 분류(hair=전부 머리, part=텍셀 색으로 판단) → UV 래스터.
# 규칙: 비헤어 삼각형(hair·part 둘 다 아님)이 닿는 텍셀(1텍셀 팽창)은 항상 0 → NEAREST 샘플 시 비헤어 표면은 보정 0 보장.
import json, sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation
R='/home/user/ulymposs_ny_boardgame/apps/juru-marble/client/assets/characters/sseopaistos_v2/'
p=json.load(open(R+'sseopaistos_v2.json'))['parts'][0]
uv=np.array(p['uv']).reshape(-1,2); idx=np.array(p['idx']).reshape(-1,3)
T=np.asarray(Image.open(R+'sseopaistos_v2_basecolor.jpg').convert('RGB')).astype(float)
hair=np.load(sys.argv[1]); part=np.load(sys.argv[2]) if sys.argv[2]!='-' else np.zeros_like(hair); out=sys.argv[3]; W=1024
part=part&~hair
def ras(sel):
    im=Image.new('1',(W,W),0); d=ImageDraw.Draw(im)
    for t in np.nonzero(sel)[0]:
        d.polygon([(uv[k][0]*W-0.5, uv[k][1]*W-0.5) for k in idx[t]], fill=1, outline=1)
    return np.asarray(im)
H=ras(hair); Pt=ras(part); N=ras(~hair&~part)
r,g,b=T.transpose(2,0,1); lum=.299*r+.587*g+.114*b; mx=T.max(2); mn=T.min(2); sat=(mx-mn)/np.maximum(mx,1)
hairlike=(lum>150)&(sat<0.32)&(b>r+8) | ((lum>175)&(sat<0.2)&(b>=r))
# part 텍셀: 머리색 텍셀만, 그리고 1텍셀 침식(경계의 섞인 색 제외)
Pm=Pt&hairlike
Nd=binary_dilation(N, iterations=1)
mask=(binary_dilation(H, iterations=2)|Pm)&~Nd
# part 삼각형 안 비머리색 텍셀은 0 (위 Pm 에서 이미 제외) — 단, H 팽창이 part 쪽 비머리색 텍셀로 번지지 않게
mask&=~(Pt&~hairlike&~H)
Image.fromarray((mask*255).astype('uint8'),'L').convert('1').save(out, optimize=True)
print('hair tris',hair.sum(),'part tris',part.sum(),'mask white',mask.sum(),'part texels hair-like',Pm.sum(),'of',Pt.sum())
np.save(out+'.npy',mask)

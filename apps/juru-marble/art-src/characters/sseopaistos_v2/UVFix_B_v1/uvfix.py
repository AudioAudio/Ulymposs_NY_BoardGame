import json,sys
src,dst=sys.argv[1],sys.argv[2]
d=json.load(open(src)); p=d['parts'][0]
T=2638; i=p['idx']; tri=i[3*T:3*T+3]; assert tri==[3093,3259,2654],tri
nv=len(p['pos'])//3; assert nv==len(p['uv'])//2==len(p['nor'])//3
new=[]
for k,v in enumerate(tri):
    p['pos']+=p['pos'][3*v:3*v+3]; p['nor']+=p['nor'][3*v:3*v+3]
    u,w=p['uv'][2*v:2*v+2]
    if v in (3093,2654): u=round(u+9/1024,4)
    p['uv']+=[u,w]; new.append(nv+k)
i[3*T:3*T+3]=new
s=json.dumps(d,separators=(',',':'),ensure_ascii=False)
open(dst,'w').write(s)
print('verts',nv,'->',len(p['pos'])//3,'tri',T,tri,'->',new,[p['uv'][2*n:2*n+2] for n in new])

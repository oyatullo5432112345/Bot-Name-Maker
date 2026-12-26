QISM='zamin'; yer(); QISM='yer'; yol(IZ,2.0,mat('#c4a877',.95),.012); yol(IZ,1.7,TOSH,.026)
JOY={'hisob':(-9.3,-8.3),'sonlar':(-3,-8.2),'sudoku':(3.1,-8.2),'xotira':(8.9,-8.0),'sozlar':(9.2,.1),'suv':(3.2,.2),'zukko':(-3,.1),'olam':(-9.4,.2),
     'hunar':(-9.3,8.3),'jamoa':(-3.6,8.5),'charx':(1.7,8.3),'reyting':(6.6,8.4),'sovga':(11,8.0)}
def joy(id):
    global OX,OY,QISM
    OX,OY=JOY[id]; QISM='yer'
def yolak(b=.9): quti(0,-.62,-.1,b,1.3,.14,TOSH,.02)

# --- me'moriy qismlar (hammasi janubga, kameraga qaragan)
OQT=mat('#efe6d3',.8,0,.08); MARMAR=mat('#f1ede4',.35,0,.06); SOYA=mat('#2b2119',.95); OYN=mat('#3f86ad',.08,.2,.22); ILIQ=mat('#f7c56b',.5,0,.1,.5); GANCH=mat('#e7d3ab',.85,0,.1); TERRA=mat('#b5522f',.75,0,.15); ZANG=mat('#5b8f86',.45,.3,.2)
TOMTAG=rasm('tosh',.9,.9,.9)
CHER=[mat('#b4472c',.75,0,.3),mat('#1c8fa3',.35,0,.25),mat('#7a5a3c',.85,0,.25)]
def zina(x,y,z,w,n,m=None,q=.2,h=.1):
    """n pog'ona, janubga tushadi; ustki sathi z"""
    for i in range(n): quti(x,y-q*(i+.5)+.0,z-h*(i+1),w+i*.16,q+.02,h,m or MARMAR,.012)
def tishli(x,y,z,W,m,s=.16,c=.08,h=.09):
    n=max(2,int(W/s))
    for i in range(n): quti(x-W/2+(i+.5)*W/n,y,z,c,c,h,m,0)
def karniz(x,y,z,W,D,m=None,tish=True,q=.12):
    """Uch qavatli karniz, tagida tishchalar"""
    m=m or OQT; quti(x,y,z,W+.08,D+.08,q*.5,m,.012); quti(x,y,z+q*.95,W+.3,D+.3,q*.55,m,.015); quti(x,y,z+q*1.5,W+.4,D+.4,q*.4,m,.012)
    quti(x,y,z+q*1.86,W+.06,D+.06,.02,TOMTAG,0)
    if tish: tishli(x,y-D/2-.09,z+q*.42,W+.16,m)
def panjara(x,y,z,w,h,m,n=3,k=4):
    for i in range(1,n): quti(x-w/2+w*i/n,y,z,.028,.03,h,m,0)
    for i in range(1,k): quti(x,y,z+h*i/k-.014,w,.03,.028,m,0)
def deraza(x,y,z,w,h,rom=None,uchli=True,tokcha=True,iliq=False):
    """Ravoqli yoki to'g'ri deraza: rom, oyna, panjara, tokcha"""
    rom=rom or OQT; g=ILIQ if iliq else OYN
    if uchli:
        h0=h*.68; b=w*.13
        plita([(-w/2-b,0),(-w/2,0)]+ravoq(w/2,h0,h,6)+[(w/2,0),(w/2+b,0)]+[(a,c) for a,c in reversed(ravoq(w/2+b,h0+.02,h+b*1.3,6))],y-.07,.1,rom,x,z); plita([(-w/2,0)]+ravoq(w/2,h0,h,6)+[(w/2,0)],y-.015,.02,g,x,z); panjara(x,y-.03,z,w,h0,rom,3,3); quti(x,y-.03,z+h0,.028,.03,h-h0-.03,rom,0); quti(x,y-.03,z+h0-.014,w,.03,.03,rom,0)
    else:
        b=.07; quti(x,y-.03,z-b,w+b*2,.1,h+b*2,rom,.012); quti(x,y-.075,z,w,.03,h,g,0); quti(x,y-.095,z,.035,.03,h,rom,0); quti(x,y-.095,z+h*.58,w,.03,.035,rom,0); quti(x,y-.06,z+h+b,w+.24,.16,.06,rom,.012)
    if tokcha: quti(x,y-.09,z-.1,w+.28,.2,.06,rom,.012)
def eshik(x,y,z,w,h,m=None):
    m=m or YONG
    for s in(-1,1):
        quti(x+s*w/4,y,z,w/2-.015,.07,h,m,.01)
        for k in range(3): quti(x+s*w/4,y-.045,z+.08+k*(h-.12)/3,w/2-.13,.03,(h-.12)/3-.08,YOGOCH,.015)
        shar(x+s*.06,y-.08,z+h*.47,.032,OLTIN,seg=8)
def ustun(x,y,z,r,h,m=None,tag=None):
    m=m or MARMAR; quti(x,y,z,r*2.9,r*2.9,r*.6,tag or m,.01); aylana(x,y,z+r*.6,[(r*1.35,0),(r*1.4,r*.25),(r*1.05,r*.5),(r,r*.7),(r*.86,h-r*2.6),(r*.95,h-r*2.5),(r*.9,h-r*2.3),(r*1.45,h-r*1.5)],m,14); quti(x,y,z+h-r*.95,r*3.1,r*3.1,r*.95,m,.012)
def yogustun(x,y,z,h,r=.09):
    sil(x,y,z,r*1.7,r*1.6,TOSH,r*1.3,10); aylana(x,y,z+r*1.6,[(r*.75,0),(r*1.3,r*2),(r*1.45,r*3.4),(r*.9,r*6),(r*.72,h*.8),(r*.9,h*.84),(r*1.7,h-r*1.6)],YONG,12)
def fonus(x,y,z):
    quti(x,y+.05,z+.2,.04,.16,.04,QORA,0); aylana(x,y-.03,z-.08,[(.0,-.05),(.05,0),(.075,.2),(.03,.27),(0,.33)],ILIQ,6); quti(x,y-.03,z+.13,.17,.17,.025,QORA,0)
def tuvak(x,y,z,k=1,b=None):
    aylana(x,y,z,[(0,0),(.12*k,0),(.17*k,.2*k),(.19*k,.2*k),(.19*k,.26*k),(.15*k,.26*k),(.14*k,.22*k),(0,.22*k)],TERRA,12); osim(random.choice(('b0','b1','b2','g0','g2','g4')),x,y,z+.22*k,.34*k)
    for _ in range(5): a=random.uniform(0,6.28); shar(x+.17*k*math.cos(a),y+.17*k*math.sin(a),z+random.uniform(.36,.55)*k,.04*k,b or random.choice(GUL),seg=6)
def qiyalik(a,b,c,d,m,qad=.13,qat=.2):
    """Cherepitsali tom yuzasi: a,b etagi (chap,o'ng), d,c tepasi"""
    a,b,c,d=[Vector(p) for p in(a,b,c,d)]; W=(b-a).length; H=((c+d)/2-(a+b)/2).length; N=(b-a).cross(d-a).normalized(); nu=max(2,round(W/qad)); nv=max(2,round(H/qat)); v=[];f=[]
    for j in range(nv*2):
        t=(j//2+j%2)/nv
        for i in range(nu*2+1): u=i/(nu*2); p=(a.lerp(b,u)).lerp(d.lerp(c,u),t); v.append(p+N*((.045 if i%2 else 0)+(.045 if j%2==0 else 0)+.01))
    n=nu*2+1
    for j in range(nv*2-1):
        for i in range(n-1): f.append((j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i))
    me=bpy.data.meshes.new('t'); me.from_pydata([tuple(p) for p in v],[],f); uvquti(me); return obj(me,m)
def valik(a,b,r,m): # tom qirrasi
    a,b=Vector(a),Vector(b); d=b-a; e=d.to_track_quat('Z','Y').to_euler(); aylana(*a,[(r,0),(r,d.length)],m,8,tuple(e))
def tom4(x,y,z,W,D,H,m,oson=.3):
    """To'rt nishabli tom; oson: tepa qirra uzunligi ulushi"""
    w,d,r=W/2,D/2,W/2*oson; A,B,C_,E_=(x-w,y-d,z),(x+w,y-d,z),(x+w,y+d,z),(x-w,y+d,z); P,Q=(x-r,y,z+H),(x+r,y,z+H)
    qiyalik(A,B,Q,P,m); qiyalik(B,C_,Q,Q,m); qiyalik(E_,A,P,P,m); quti(x,y,z-.08,W+.06,D+.06,.09,YONG,.01)
    me=bpy.data.meshes.new('o'); me.from_pydata([C_,E_,P,Q],[],[(0,1,2,3)]); uvquti(me); obj(me,m)
    for a,b in((A,P),(B,Q),(P,Q),(C_,Q),(E_,P)): valik(a,b,.06,m)
def tom2(x,y,z,W,D,H,m,old=None):
    """Old tomoni uchburchak (fronton) tom"""
    w,d=W/2,D/2; qiyalik((x-w,y+d,z),(x-w,y-d,z),(x,y-d,z+H),(x,y+d,z+H),m); qiyalik((x+w,y-d,z),(x+w,y+d,z),(x,y+d,z+H),(x,y-d,z+H),m); valik((x,y-d,z+H),(x,y+d,z+H),.06,m)
    for s in(-1,1): valik((x+s*w,y-d,z),(x,y-d,z+H),.05,old or OQT)
    plita([(-w+.1,0),(w-.1,0),(0,H-.05)],y-d+.12,.1,old or OQT,x,z)
def tirgak(x,y,z,r,h,m,seg=8): return aylana(x,y,z,[(r,0),(r,h)],m,seg,silliq=False)
def muqarnas(x,y,z,r,m,n=14,q=2):
    for j in range(q):
        for i in range(n+j*2): a=2*math.pi*(i+.5*(j%2))/(n+j*2); rr=r+.05*j; aylana(x+rr*math.cos(a),y+rr*math.sin(a),z+j*.1,[(0,0),(.045,.05),(.055,.1),(.0,.1)],m,6)
def minora(x,y,z,r,h,bosh=None):
    """Minora: sakkiz qirrali tag, naqsh belbog'lar, muqarnas, ayvoncha, gumbaz"""
    aylana(x,y,z,[(r*1.35,0),(r*1.35,.34),(r*1.2,.42)],TOSH,8,silliq=False); aylana(x,y,z+.42,[(r*1.05,0),(r*.8,h-.42)],GISHT,24)
    for k,(t,m,hh) in enumerate(((.12,HOSHIYA,.14),(.36,KOSHIN,.3),(.64,HOSHIYA,.14),(.86,KOSHIN,.22))): rr=r*(1.05-.25*t)+.012; aylana(x,y,z+.42+(h-.42)*t,[(rr,0),(rr+.015,.02),(rr+.012-.004,hh-.02),(rr-.01,hh)],m,24)
    muqarnas(x,y,z+h-.14,r*.86,GANCH,12); R=r*1.28; sil(x,y,z+h+.06,R,.07,GANCH,R,20)
    for i in range(12): a=2*math.pi*i/12; quti(x+R*.92*math.cos(a),y+R*.92*math.sin(a),z+h+.13,.03,.03,.17,FIRUZA,0)
    aylana(x,y,z+h+.29,[(R*.88,0),(R*.98,0),(R*.98,.03),(R*.88,.03)],FIRUZA,20); aylana(x,y,z+h+.13,[(r*.55,0),(r*.55,.42)],GANCH,12)
    for i in range(8): a=2*math.pi*i/8+.39; q=joyla(x+r*.56*math.sin(a),y-r*.56*math.cos(a),z+h+.17,a,lambda:quti(0,0,0,r*.24,.02,.28,SOYA,0))
    sil(x,y,z+h+.53,r*.74,.06,HOSHIYA,r*.74,16); gumbaz(x,y,z+h+.58,r*.66,bosh or FIRUZA,1.25,14,28)
def hujra(x,y,z,W,n,qav,H=1.2,q=.5,ich='deraza'):
    """Ravoqli hujralar qatori, qav qavat"""
    w=W/n
    for j in range(qav):
        for i in range(n):
            cx=x-W/2+w*(i+.5); zz=z+j*H
            peshtoq(cx,y,zz,w,H,w*.62,H*.48,H*.8,.32,GISHT,GANCH,.3); plita([(-w*.5+.04,H*.1),(-w*.5+.075,H*.1),(-w*.5+.075,H-.075),(w*.5-.075,H-.075),(w*.5-.075,H*.1),(w*.5-.04,H*.1),(w*.5-.04,H-.04),(-w*.5+.04,H-.04)],y-.02,.03,FIRUZA,cx,zz)
            for s in(-1,1): shar(cx+s*w*.33,y-.0,zz+H*.79,.045,KOK,seg=8)
            if j==0 and ich=='eshik': eshik(cx,y+.24,zz,w*.44,H*.62)
            else: deraza(cx,y+.27,zz+H*.16,w*.34,H*.5,YONG,True,False)
        if j: quti(x,y-.0,z+j*H-.04,W+.04,.12,.08,HOSHIYA,.0); tishli(x,y-.05,z+j*H-.1,W,GANCH)
    quti(x,y+.3+q/2,z,W,q,H*qav,GISHT,0)
def bayroqcha(x,y,z,m): # osma bayroq
    plita([(-.17,.9),(-.17,.12),(0,0),(.17,.12),(.17,.9)],y,.02,m,x,z); quti(x,y,z+.9,.44,.05,.04,OLTIN,.01)
def poy(W,D,h=.3,y=2,w=1.4,n=3): # poydevor va zina
    quti(0,y,0,W,D,h,TOSH,.03); quti(0,y,h,W-.1,D-.1,.05,MARMAR,.015); quti(0,y,h+.05,W-.45,D-.45,.004,TOMTAG,0); yy=y-D/2; zina(0,yy,h+.05,w,n); return h+.05

# 1. Tez hisob: ikki qavatli hisobxona, peshtoqida ulkan cho't
joy('hisob'); z=poy(5.2,3.0)
for s in(-1,1): hujra(s*1.85,1.35,z,1.35,1,2,1.25,1.6); karniz(s*1.85,2.4,z+2.5,1.4,2.2,GANCH); quti(s*1.85,2.4,z+2.72,1.5,2.2,.1,TERRA,.02); minora(s*2.4,1.0,z-.05,.2,2.7)
quti(0,2.5,z,2.5,1.9,3.3,GISHT,.02)
for s in(-1,1): quti(s*1.12,1.2,z,.42,.9,3.45,GISHT,.03); quti(s*1.12,.74,z+.35,.26,.04,2.85,KOSHIN,.0); quti(s*1.12,1.2,z,.52,1.0,.3,MARMAR,.02)
quti(0,1.2,z+3.0,2.5,.9,.62,GISHT,.03); quti(0,.74,z+3.13,2.3,.05,.36,HOSHIYA,0); karniz(0,1.2,z+3.62,2.55,.9,GANCH); quti(0,1.45,z,1.85,.1,3.0,SOYA,0)
for zz in(.28,2.42,2.92): quti(0,1.18,z+zz,1.86,.3,.1,YONG,.02)
for i,(zz,m,k) in enumerate([(2.68,QIZIL,2),(2.1,HAVO,6),(1.68,SARIQ,4),(1.26,YASHIL,7),(.84,QIZIL,3),(.5,BINAF,5)]):
    aylana(-.93,1.15,z+zz,[(.025,0),(.025,1.86)],OLTIN,8,(0,math.pi/2,0)); n=5 if i==0 else 9
    for j in range(n): x=(-.8+j*.165) if j<k else(.8-(n-1-j)*.165); aylana(x,1.15,z+zz,[(.04,-.075),(.13,-.055),(.17,0),(.13,.055),(.04,.075)],m,14,(0,math.pi/2,0))
gumbaz(0,2.55,z+3.3,.98,FIRUZA,1.05,22,44); aylana(0,2.55,z+3.2,[(1.02,0),(1.06,.05),(1.06,.2),(1.0,.24)],HOSHIYA,40)
for s in(-1,1): tuvak(s*.95,.35,z,1); fonus(s*1.12,.68,z+1.9)
for x,t,m in((-1.75,'+',HAVO),(1.75,'=',QIZIL)): quti(x,.42,0,.5,.5,.5,m,.05); yozuv(t,x,.16,.25,.45,OQ,.02)
# 2. Sonlar siri: soat minorasi va sonli kublar
joy('sonlar'); z=poy(5,3.1)
quti(0,2.45,z,2.5,1.9,1.75,GISHT,.02); peshtoq(0,1.25,z,1.25,1.95,.72,1.0,1.5,.3,MARMAR,SOYA,.28); eshik(0,1.48,z,.66,1.05); quti(0,1.24,z+1.62,1.1,.04,.22,HOSHIYA,0)
for s in(-1,1): deraza(s*.92,1.5,z+.5,.34,.85,None,True); ustun(s*.62,1.12,z,.075,1.95)
karniz(0,2.45,z+1.75,2.5,1.9); 
for s in(-1,1):
    for yy in(1.62,3.28): sil(s*1.14,yy,z+1.93,.09,.28,GANCH,.07,8); shar(s*1.14,yy,z+2.28,.09,OLTIN,seg=10)
quti(0,2.45,z+1.93,1.62,1.5,2.0,GISHT,.02)
for s in(-1,1): quti(s*.74,1.72,z+1.93,.2,.1,2.0,MARMAR,.01)
def soat(R):
    sil(0,0,0,R,.1,OLTIN,R,40,(math.pi/2,0,0)); sil(0,-.05,0,R*.88,.08,OQ,R*.88,40,(math.pi/2,0,0))
    for k in range(12): a=k*math.pi/6; yozuv(str(k or 12),R*.68*math.sin(a),-.14,R*.68*math.cos(a),R*.27,KOK,.008,qalin=.003)
    quti(.0,-.16,-.04,.05,.02,R*.42,QORA,0,0,0,0); quti(R*.22,-.17,-.02,R*.5,.02,.045,QORA,0,0,0,-.35); shar(0,-.17,0,.05,OLTIN,seg=10)
joyla(0,1.68,z+3.0,0,lambda:soat(.62)); karniz(0,2.45,z+3.93,1.62,1.5)
for s in(-1,1):
    for yy in(1.9,3.0): ustun(s*.55,yy,z+4.1,.07,.85)
aylana(0,2.45,z+4.75,[(0,-.4),(.16,-.36),(.22,-.05),(.28,-.02),(0,-.0)],OLTIN,16); karniz(0,2.45,z+4.95,1.25,1.25,None,False); tom4(0,2.45,z+5.14,1.62,1.62,1.35,CHER[1],0.02); sil(0,2.45,z+6.45,.03,.5,OLTIN,.01,8); shar(0,2.45,z+6.6,.09,OLTIN,seg=10)
R=[QIZIL,SARIQ,YASHIL,HAVO,BINAF,PUSHTI]
def kub(x,y,zz,a,t,m,rr=0): joyla(x,y,zz,rr,lambda:(quti(0,0,0,a,a,a,m,a*.09),quti(0,-a*.48,a*.12,a*.76,.05,a*.76,OQ,.02),yozuv(t,0,-a*.52,a*.5,a*.68,KOK,.015)))
for x,y,zz,t,m,rr in((-2.0,1.0,z,'1',0,.12),(-1.35,.92,z,'2',3,-.1),(-1.7,.98,z+.62,'3',1,.2),(1.35,.92,z,'5',2,.1),(2.0,1.0,z,'8',4,-.12),(1.68,.98,z+.62,'?',5,-.18)): kub(x,y,zz,.6,t,R[m],rr)
for s in(-1,1): tuvak(s*2.1,3.0,z,1.3)
# 3. Mini sudoku: madrasa
joy('sudoku'); z=poy(5.3,3.3)
for s in(-1,1): hujra(s*1.85,1.3,z,1.4,2,2,1.15,1.7,'eshik'); karniz(s*1.85,2.4,z+2.3,1.45,2.3,GANCH); quti(s*1.85,2.4,z+2.5,1.6,2.3,.08,TERRA,.01); minora(s*2.62,.95,z-.05,.24,3.5)
peshtoq(0,.85,z,2.5,4.3,1.7,1.25,1.95,.8,GISHT,GANCH,.62); quti(0,2.4,z,2.5,1.6,3.4,GISHT,.02); quti(0,1.6,z+2.6,2.5,.1,1.7,GISHT,0); eshik(0,1.42,z,.86,1.15); deraza(-.62,1.45,z+.35,.26,.7,YONG,True,False); deraza(.62,1.45,z+.35,.26,.7,YONG,True,False)
for s in(-1,1): quti(s*1.08,.83,z+.3,.24,.04,3.85,KOSHIN,0); quti(s*.915,.82,z+.1,.05,.06,4.0,FIRUZA,0); sil(s*.84,.84,z,.045,1.35,FIRUZA,.045,10)
quti(0,.83,z+3.88,1.8,.04,.28,HOSHIYA,0); karniz(0,1.25,z+4.3,2.52,.82,GANCH); quti(0,.8,z+2.18,1.62,.08,1.62,OLTIN,.02); surat(0,.75,z+2.25,1.48,1.48,'sudoku')
aylana(0,2.7,z+3.4,[(1.02,0),(1.02,.5),(1.08,.54),(1.08,.64)],KOSHIN,44); gumbaz(0,2.7,z+4.02,1.02,FIRUZA,1.15,26,52); muqarnas(0,2.7,z+3.86,1.0,GANCH,30,1)
for s in(-1,1): gumbaz(s*1.85,2.6,z+2.56,.5,FIRUZA,1.1,16,32); fonus(s*1.0,.76,z+1.75); tuvak(s*1.0,.5,z,1.1)
# 4. Xotira kartalari: rasmlar galereyasi
joy('xotira'); z=poy(5.3,3.1,.36,2,2.6,4)
quti(0,2.75,z,4.8,1.5,2.7,OQT,.02); karniz(0,2.1,z+2.7,4.9,2.75); tom2(0,2.15,z+2.9,3.0,2.8,.95,CHER[1]); joyla(0,.78,z+3.28,0,lambda:(sil(0,0,0,.24,.08,OLTIN,.24,24,(math.pi/2,0,0)),yozuv('2',0,-.1,0,.3,OQ,.01)))
for s in(-1,1): quti(s*2.45,2.1,z+2.9,.07,2.7,.3,OQT,.01); quti(s*2.0,.78,z+3.14,.95,.07,.06,OQT,.01); tuvak(s*2.2,.98,z+2.9,.8); [quti(s*(1.62+i*.15),.78,z+2.9,.05,.05,.24,OQT,0) for i in range(6)]
for x in(-2.25,-1.35,-.5,.5,1.35,2.25): ustun(x,.95,z,.12,2.7)
eshik(0,1.98,z,.74,1.75); quti(0,1.98,z+1.78,1.05,.16,.12,OQT,.02)
def karta(x,y,zz,a,f,rr=0): joyla(x,y,zz,rr,lambda:(quti(0,.03,-.05,a+.14,.08,a*1.3+.12,OLTIN,.02),quti(0,-.01,-.02,a+.06,.06,a*1.3+.05,OQ,.01),surat(0,-.045,0,a,a*1.3,f)))
for x,f in((-1.78,'k-olma'),(-.92,'k-orqa'),(.92,'k-orqa'),(1.78,'k-olma')): karta(x,1.95,z+.75,.62,f)
for x,f,rr in((-2.05,'k-mushuk',.2),(2.05,'k-soat',-.2)): karta(x,.25,.12,.86,f,rr); joyla(x,.25,0,rr,lambda:(quti(-.3,.2,0,.06,.5,.08,YONG,.01),quti(.3,.2,0,.06,.5,.08,YONG,.01)))
for x in(-1.8,1.8): fonus(x,.8,z+1.7)
# 5. So'z ustasi: kutubxona, tomi ochiq kitob
joy('sozlar'); z=poy(5.2,3.1)
quti(0,2.45,z,4.3,2.0,2.15,GISHT,.02)
for s in(-1,1): quti(s*2.1,1.5,z,.3,.3,2.15,MARMAR,.03); quti(s*.72,1.42,z,.2,.12,2.15,MARMAR,.02)
for x in(-1.7,-1.12,1.12,1.7): deraza(x,1.44,z+.55,.36,1.2,None,True,True,True)
peshtoq(0,1.1,z,1.3,1.95,.78,.95,1.5,.35,MARMAR,SOYA,.3); eshik(0,1.35,z,.72,1.0,mat('#1e5a45',.5)); quti(0,1.08,z+1.66,1.05,.04,.2,KOK,.01); yozuv("A B D",0,1.05,z+1.76,.17,OLTIN,.01,qalin=.003); karniz(0,2.45,z+2.15,4.35,2.0)
quti(0,2.35,z+2.34,4.0,2.15,.16,QIZIL,.05)
for s in(-1,1):
    n=12; v=[];f=[]
    for i in range(n+1):
        t=i/n; X=s*(.02+1.88*t); Zt=.18+.42*math.sin(min(1,t*1.25)*math.pi*.8)**.9*(1-t*.25)
        for y,h in((-1.0,0),(-1.0,Zt),(1.0,Zt+.55),(1.0,0)): v.append((X,y,h))
    for i in range(n):
        for k in range(3): a=4*i+k; q=(a,a+4,a+5,a+1); f.append(q if s>0 else q[::-1])
    a=4*n; f.append((a,a+3,a+2,a+1) if s>0 else(a,a+1,a+2,a+3)); me=bpy.data.meshes.new('k'); me.from_pydata(v,[],f); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); uvquti(me); obj(me,OQ,0,2.35,z+2.5)
    for k in range(9):
        zz=lambda t,y:.18+.42*math.sin(min(1,t*1.25)*math.pi*.8)**.9*(1-t*.25)+.55*(y+1)/2; y=.78-k*.19; L_=.62 if k==8 else .74
        if k==0: L_=.45
        v=[];f=[]
        for i in range(7): t=.14+L_*i/6; v+=[(s*(.02+1.88*(t if s>0 else 1.02-t)),y-.035,zz(t if s>0 else 1.02-t,y-.035)+.012),(s*(.02+1.88*(t if s>0 else 1.02-t)),y+.035,zz(t if s>0 else 1.02-t,y+.035)+.012)]
        for i in range(6): a=2*i; f.append((a,a+2,a+3,a+1))
        me=bpy.data.meshes.new('q'); me.from_pydata(v,[],f); uvquti(me); obj(me,QIZIL if k==0 else KOK,0,2.35,z+2.5)
plita([(-.09,0),(.09,0),(.09,-.75),(0,-.62),(-.09,-.75)],1.28,.03,SARIQ,.0,z+2.6)
for x,t,m,y,rr,a in((-2.05,'A',QIZIL,.55,.15,.62),(-1.4,'B',SARIQ,.38,-.1,.55),(1.4,"O'",HAVO,.38,.1,.55),(2.05,'Sh',YASHIL,.55,-.18,.62)): kub(x,y,0,a,t,m,rr)
for s in(-1,1): fonus(s*.72,1.32,z+1.45); tuvak(s*2.3,.95,z-.35 if False else 0,1.2)
# 6. Suv o'lchash: suv tegirmoni
joy('suv'); z=poy(5.2,3.3,.22,2,.01,1); SUVR=mat('#4fc3e8',.06,0,.2,.25); PAXSA=mat('#ecdcb8',.9,0,.12)
quti(.95,2.55,z,2.7,1.9,1.45,TOSH,.03); quti(.95,2.5,z+1.45,3.0,2.2,.12,YONG,.02); quti(.95,2.5,z+1.57,2.8,2.0,1.25,PAXSA,.01)
for x in(-.4,.0,.95-.33,.95+.33,1.9,2.3): quti(x,1.47,z+1.57,.12,.1,1.25,YONG,.01)
for zz in(1.57,2.12,2.72): quti(.95,1.47,z+zz,2.85,.09,.1,YONG,.01)
for x,ry in((-.2,.62),(2.1,-.62)): quti(x,1.48,z+1.62,.09,.06,.62,YONG,0,0,0,ry)
for x in(.31,1.6): deraza(x,1.46,z+2.24,.4,.4,YOGOCH,False)
quti(.95,1.44,z+2.24,.42,.06,.4,OYN,0); panjara(.95,1.42,z+2.24,.42,.4,YONG)
qiyalik((-.85,1.2,z+2.78),(2.75,1.2,z+2.78),(2.75,2.5,z+4.05),(-.85,2.5,z+4.05),CHER[0]); qiyalik((2.75,3.8,z+2.78),(-.85,3.8,z+2.78),(-.85,2.5,z+4.05),(2.75,2.5,z+4.05),CHER[0]); valik((-.9,2.5,z+4.08),(2.8,2.5,z+4.08),.08,CHER[0])
for x in(-.5,2.4): v=[(x,1.5,z+2.75),(x,3.5,z+2.75),(x,2.5,z+3.9)]; me=bpy.data.meshes.new('f'); me.from_pydata([(a+d,b,c) for d in(-.05,.05) for a,b,c in v],[],[(0,2,1),(3,4,5)]); uvquti(me); obj(me,PAXSA)
quti(1.9,2.9,z+3.2,.42,.42,1.35,GISHT,.02); quti(1.9,2.9,z+4.55,.56,.56,.1,OQT,.02); sil(1.9,2.9,z+4.65,.1,.18,TERRA,.08,8)
peshtoq(.95,1.5,z,1.0,1.4,.62,.7,1.08,.16,OQT,SOYA,.1); eshik(.95,1.56,z,.56,.78); deraza(1.9,1.6,z+.45,.38,.62,OQT,True); fonus(.3,1.52,z+.95)
aylana(-1.45,1.35,.0,[(0,.42),(.95,.42),(.95,.62),(1.18,.62),(1.18,0)],TOSH,30); aylana(-1.45,1.35,.52,[(0,0),(.95,0)],SUVR,30)
for y in(2.95,3.6): peshtoq(-1.45,y,z-.05,.62,2.35,.34,1.5,1.9,.14,TOSH,SOYA,5) if False else quti(-1.45,y,z,.36,.24,2.35,TOSH,.02)
quti(-1.45,2.75,z+2.35,.5,2.1,.12,TOSH,.02); quti(-1.62,2.75,z+2.47,.1,2.1,.16,YONG,.01); quti(-1.28,2.75,z+2.47,.1,2.1,.16,YONG,.01); quti(-1.45,2.74,z+2.47,.24,2.1,.1,SUVR,0); quti(-1.45,1.66,z+1.75,.22,.05,.8,SUVR,.01)
for x,s,m in((-2.3,.62,KOK),(.05,.85,QIZIL),(1.95,.72,SARIQ),(2.42,.5,YASHIL)):
    y=.62; aylana(x,y,z,[(0,0),(.24*s,0),(.28*s,.05*s),(.4*s,.32*s),(.37*s,.6*s),(.17*s,.86*s),(.15*s,1.03*s),(.24*s,1.14*s),(.24*s,1.18*s),(.15*s,1.16*s),(.1*s,.95*s)],m,22); aylana(x,y,z+.38*s,[(.405*s,0),(.41*s,.05*s),(.4*s,.12*s)],OQ,22); aylana(x,y,z+.62*s,[(.365*s,0),(.34*s,.05*s)],OLTIN,22)
    for q in(-1,1):
        for i in range(6): a=-1.2+i*.45; shar(x+q*(.2*s+.16*s*math.cos(a)),y,z+(.92+.17*math.sin(a))*s,.035*s,m,seg=6)
OXs,OYs=OX,OY; qism('charxpalak',OX-1.45,OY+1.35,1.5)
for s in(-.26,.26):
    for a,b in((.98,1.08),(.55,.62)): aylana(0,s,0,[(a,-.045),(b,-.045),(b,.045),(a,.045),(a,-.045)],YONG,32,(math.pi/2,0,0))
    for k in range(12): a=k*math.pi/6; quti(.52*math.cos(a),s,.52*math.sin(a)-.03,1.0,.05,.06,YOGOCH,0,0,0,-a)
for k in range(16): a=k*math.pi/8; quti(1.02*math.cos(a),0,1.02*math.sin(a)-.14,.045,.5,.28,YOGOCH,.008,0,0,-a)
sil(0,.55,0,.1,1.1,QORA,.1,14,(math.pi/2,0,0)); aylana(0,-.3,0,[(0,.06),(.2,.06),(.2,-.06),(0,-.06)],QORA,14,(math.pi/2,0,0)); QISM='yer'; OZ=0; OX,OY=OXs,OYs
for s in(.48,-.48): quti(-1.45,1.35+s,.3,.22,.12,1.32,YONG,.02)
# 7. Zukko topishmoqlar: rasadxona
joy('zukko'); quti(0,2.35,0,5.2,3.9,.2,TOSH,.03); aylana(0,2.45,.2,[(2.25,0),(2.25,.12),(2.12,.12),(2.12,.24),(0,.24)],MARMAR,8,silliq=False); z=.44
aylana(0,2.45,z,[(1.92,0),(1.92,.18),(1.86,.24),(1.84,2.1)],GISHT,48); aylana(0,2.45,z+2.1,[(1.86,0),(1.92,.05),(1.92,.33),(1.99,.38),(1.99,.45),(1.7,.45)],HOSHIYA,48); muqarnas(0,2.45,z+1.96,1.84,GANCH,44,1)
for k in range(-3,4):
    a=k*.52
    if k: joyla(1.86*math.sin(a),2.45-1.86*math.cos(a),z,a,lambda:(deraza(0,0,.45,.42,1.15,GANCH,True,True,True),quti(-.42,.0,.2,.1,.08,1.72,KOSHIN,0)))
aylana(0,2.45,z+2.55,[(1.58,0),(1.58,.62),(1.66,.66),(1.68,.74),(1.6,.78)],KOSHIN,48)
for k in range(-4,5): a=k*.36; joyla(1.585*math.sin(a),2.45-1.585*math.cos(a),z+2.62,a,lambda:deraza(0,0,0,.2,.42,OQT,True,False,True))
gumbaz(0,2.45,z+3.32,1.56,FIRUZA,1.1,34,68)
peshtoq(0,.2,z-.24,2.0,3.3,1.15,1.35,2.1,.55,GISHT,GANCH,.42); eshik(0,.58,z-.2,.72,1.2); deraza(0,.6,z+1.3,.3,.42,YONG,True,False)
for s in(-1,1): quti(s*.8,.18,z,.26,.04,2.85,KOSHIN,0); minora(s*1.24,.5,.2,.19,3.5); fonus(s*.62,.12,z+1.35)
quti(0,.18,z+2.42,1.3,.04,.24,HOSHIYA,0); karniz(0,.47,z+3.06,2.02,.56,GANCH); joyla(0,.16,z+2.05,0,lambda:(sil(0,0,0,.33,.07,OLTIN,.33,26,(math.pi/2,0,0)),sil(0,-.04,0,.27,.06,KOK,.27,26,(math.pi/2,0,0)),yozuv('?',0,-.12,0,.46,SARIQ,.012)))
zina(0,.12,.28,1.5,2); 
for x in(-2.15,2.15): tuvak(x,.75,.2,1.35)
sil(2.0,1.35,.2,.05,.8,QORA,.04,8)
# 8. Maktab olami
joy('olam'); z=poy(6,3.3,.3,2.2,1.9,3); DEV=mat('#f2d9a0',.85,0,.08)
for s in(-1,1):
    quti(s*1.85,2.65,z,2.0,2.0,2.5,DEV,.01); quti(s*1.85,2.65,z,2.08,2.08,.26,TOSH,.015); quti(s*1.85,1.66,z+1.3,2.04,.08,.08,OQT,.01)
    for x in(.98,2.72): 
        for k in range(8): quti(s*(x+.0),1.63,z+.28+k*.275,.24 if k%2 else .17,.08,.25,OQT,.012)
    for x in(1.35,1.85,2.35):
        for zz in(.5,1.55): deraza(s*x,1.67,z+zz,.32,.62,None,False)
    karniz(s*1.85,2.65,z+2.5,2.0,2.0); tom4(s*1.85,2.65,z+2.75,2.4,2.4,.95,CHER[0],.18); quti(s*1.4,3.1,z+3.1,.24,.3,.85,GISHT,.01); quti(s*1.4,3.1,z+3.95,.32,.38,.07,OQT,.01)
quti(0,2.4,z,1.72,2.3,3.05,DEV,.01); karniz(0,2.4,z+3.05,1.74,2.3); tom2(0,2.4,z+3.26,2.1,2.7,.75,CHER[0]); quti(0,2.5,z+3.5,.95,.95,1.1,DEV,.01)
joyla(0,2.0,z+4.18,0,lambda:soat(.36)); karniz(0,2.5,z+4.6,.95,.95); tom4(0,2.5,z+4.82,1.25,1.25,1.0,CHER[0],.02); sil(0,2.5,z+5.75,.025,.4,OLTIN,.01,8)
for x in(-.72,-.3,.3,.72): ustun(x,.86,z,.075,1.6)
karniz(0,1.05,z+1.6,1.75,.65); 
for i in range(9): quti(-.8+i*.2,.78,z+1.79,.05,.05,.24,OQT,0)
quti(0,.78,z+2.02,1.75,.08,.05,OQT,.01); eshik(0,1.22,z,.7,1.2); quti(0,1.24,z+1.22,.72,.04,.24,ILIQ,0)
for x in(-.45,0,.45): deraza(x,1.25,z+2.08,.26,.62,None,True,False)
sil(2.62,.35,0,.045,3.6,OQT,.03,10); shar(2.62,.35,3.66,.07,OLTIN,seg=8); sil(2.62,.35,0,.2,.16,MARMAR,.16,12)
for k,m in enumerate((mat('#1eb53a',.7,0,.05),OQ,mat('#0099b5',.7,0,.05))):
    v=[(i*.1,.05*math.sin(i*.75),j*.2) for j in(0,1) for i in range(12)]; me=bpy.data.meshes.new('b'); me.from_pydata(v,[],[(i,i+1,i+13,i+12) for i in range(11)]); uvquti(me); obj(me,m,2.66,.33,2.95+k*.2)
for x in(-2.5,-1.9,-1.3,1.3,1.9): osim(('b0','b1','b2')[k%3],x,1.2,.3,.36)
# 9. Milliy hunar: savdo toqi
joy('hunar'); z=poy(5.4,3.6,.22,2.1,1.5,2); GT=mat('#cfa268',.85,0,.16)
hujra(0,1.75,z,4.8,4,1,1.9,2.0,'eshik'); karniz(0,3.0,z+1.9,4.9,2.4,GANCH); peshtoq(0,1.2,z,1.7,2.75,1.05,1.25,1.95,.7,GISHT,SOYA,.5); eshik(0,1.64,z,.8,1.1); quti(0,1.18,z+2.3,1.55,.04,.28,HOSHIYA,0); karniz(0,1.6,z+2.75,1.72,.75,GANCH)
for s in(-1,1): quti(s*.7,1.18,z+.15,.2,.04,2.05,KOSHIN,0)
aylana(0,2.9,z+2.05,[(1.2,0),(1.2,.75),(1.28,.8),(1.28,.88)],GISHT,8,silliq=False)
for k in(-1,0,1): a=k*.785; joyla(1.12*math.sin(a),2.9-1.12*math.cos(a),z+2.2,a,lambda:deraza(0,0,0,.3,.48,GANCH,True,False))
gumbaz(0,2.9,z+2.9,1.12,GT,.95,18,40,False); aylana(0,2.9,z+3.9,[(.22,0),(.22,.28),(.28,.32)],GANCH,8,silliq=False); gumbaz(0,2.9,z+4.2,.24,FIRUZA,1.2,10,20)
for x,y,rr in((-1.75,2.7,.62),(1.75,2.7,.62)): aylana(x,y,z+2.05,[(rr+.06,0),(rr+.06,.22),(rr+.1,.26)],GISHT,8,silliq=False); gumbaz(x,y,z+2.3,rr,GT,.95,12,30,False); aylana(x,y,z+2.86,[(.12,0),(.12,.16),(.15,.18)],GANCH,8); gumbaz(x,y,z+3.04,.13,FIRUZA,1.2,8,16)
for x,m1 in((-1.8,QIZIL),(1.8,HAVO)):
    for sx in(-.68,.68):
        yogustun(x+sx,.42,z-.22,1.55,.05)
    for k in range(9):
        m=m1 if k%2==0 else OQ; X=x-.72+k*.18; v=[(X-.09,.3,z+1.36),(X+.09,.3,z+1.36),(X+.09,1.5,z+1.85),(X-.09,1.5,z+1.85),(X-.09,.3,z+1.2),(X+.09,.3,z+1.2),(X,.3,z+1.13)]; me=bpy.data.meshes.new('s'); me.from_pydata(v,[],[(0,1,2,3),(4,5,1,0),(4,6,5)]); uvquti(me); obj(me,m)
    quti(x,.72,z-.22,1.3,.5,.62,YOGOCH,.02); quti(x,.72,z+.4,1.4,.58,.05,YONG,.01)
    for k in range(3): quti(x-.43+k*.43,.46,z-.15,.36,.03,.45,YONG,.02)
    for k in range(5): xx=x-.52+k*.26; aylana(xx,.62,z+.45,[(0,0),(.05,0),(.08,.05),(.12,.12),(.1,.11),(0,.05)],[KOK,OQ,FIRUZA,SARIQ,QIZIL][k],14)
    for k in range(4): xx=x-.45+k*.3; aylana(xx,.9,z+.45,[(0,0),(.06,0),(.11,.1),(.05,.22),(.07,.28)],[FIRUZA,TERRA,KOK,OQ][k],12)
    quti(x,1.55,z+.55,1.2,.04,.75,ADRAS,0)
    for k in range(3): aylana(x-.4+k*.4,1.5,z+1.05,[(0,0),(.12,.0),(.17,.03),(0,.035)],[KOK,FIRUZA,QIZIL][k],18,(math.pi/2,0,0))
for x,s in((-.85,1),(.88,.8),(.62,.55)): aylana(x,.5,z-.22,[(0,0),(.14*s,0),(.25*s,.2*s),(.21*s,.42*s),(.1*s,.54*s),(.16*s,.68*s)],TERRA if s<1 else KOK,18)
quti(0,-.05 if False else .25,z-.06 if False else .0,.0001,.0001,.0001,OQ,0)
# 10. Zukko jamoalar: amfiteatr
joy('jamoa'); aylana(0,2.1,0,[(2.62,0),(2.62,.14),(2.55,.18),(0,.18)],TOSH,56)
for k in range(4): r=1.5+k*.3; aylana(0,2.1,.18,[(r,0),(r,.2*(k+1)),(r+.24,.2*(k+1)),(r+.24,.2*(k+1)-.03),(r+.3,.2*(k+1)-.03),(r+.3,0)],[MARMAR,OQT][k%2],40,(0,0,math.pi/2),True,0,math.pi)
for i in range(11): # orqadagi ravoqli devor
    a=math.pi*(i+.5)/11; R=2.62; 
    if .25<a<math.pi-.25: joyla(R*math.cos(a),2.1+R*math.sin(a),.1,a+math.pi/2+math.pi,lambda:(peshtoq(0,-.12,0,.76,1.75,.44,1.0,1.38,.2,GANCH,SOYA,.17),quti(0,-.02,1.75,.8,.34,.1,OQT,.01),quti(0,-.02,1.93,.7,.2,.05,OQT,0)))
quti(0,4.45,.2,3.3,.3,2.9,GISHT,.02); karniz(0,4.45,3.1,3.3,.3,GANCH); quti(0,4.26,1.35,2.9,.08,1.6,OLTIN,.02); quti(0,4.21,1.42,2.76,.05,1.46,mat('#12263f',.4),0)
for i in range(6):
    for j in range(3): m=[HAVO,SARIQ,QIZIL,YASHIL,BINAF][(i+j*2)%5]; quti(-1.13+i*.45,4.17,1.5+j*.46,.38,.05,.38,m,.015); 
for s in(-1,1): minora(s*1.85,4.35,.15,.2,3.2); bayroqcha(s*1.42,4.24,2.2,[QIZIL,HAVO][s>0]) if False else None
for x,m,t in((-1.05,QIZIL,'1'),(0,HAVO,'2'),(1.05,SARIQ,'3')):
    quti(x,1.3,.18,.86,.62,.1,MARMAR,.02); quti(x,1.3,.28,.72,.44,.66,m,.03); quti(x,1.07,.36,.5,.03,.48,OQ,.015); yozuv(t,x,1.04,.6,.42,m,.012); quti(x,1.26,.94,.84,.58,.07,OQT,.02); sil(x+.2,1.2,1.01,.1,.04,QORA,.1,14); shar(x+.2,1.2,1.06,.075,SARIQ if m!=SARIQ else QIZIL,seg=12); aylana(x-.2,1.25,1.01,[(.015,0),(.015,.22),(.035,.24),(.035,.32),(0,.34)],QORA,8)
aylana(0,1.95,.185,[(0,0),(.85,0)],HOSHIYA,40)
# 11. Omadli charxpalak
joy('charx'); z=poy(4.6,3.0,.22,2,1.2,2)
for y in(1.45,2.65):
    for s in(-1,1): quti(s*.66,y,z,.17,.17,3.35,OQT,.02,0,0,-s*.39); quti(s*1.27,y,z,.42,.4,.14,HAVO,.02)
    for zz,w in((.75,2.05),(1.6,1.4),(2.4,.8)): quti(0,y,z+zz,w,.08,.08,OQT,.01)
    for s in(-1,1): quti(s*.4,y,z+.78,.05,.05,1.0,OQT,0,0,0,s*.85)
for i in range(15): # panjara
    x=-2.15+i*.307
    if abs(x)>.6: quti(x,.62,z,.04,.04,.42,OQT,0); shar(x,.62,z+.45,.035,OLTIN,seg=6)
for s in(-1,1): quti(s*1.4,.62,z+.3,1.55,.03,.04,OQT,0); quti(s*1.4,.62,z+.12,1.55,.03,.04,OQT,0); quti(s*.6,.62,z,.12,.12,1.35,HAVO,.01); shar(s*.6,.62,z+1.42,.09,OLTIN,seg=10)
plita([(-.72,0),(.72,0),(.72,.2)]+[(.72*math.cos(t*math.pi/8),.2+.3*math.sin(t*math.pi/8)) for t in range(1,8)]+[(-.72,.2)],.58,.07,QIZIL,0,z+1.25)
for i in range(9): a=i*math.pi/8; shar(.62*math.cos(a),.55,z+1.47+.23*math.sin(a),.032,LAMPA,seg=6)
quti(-1.85,1.55,z,.85,.8,1.05,HAVO,.02); quti(-1.85,1.14,z+.45,.55,.03,.42,ILIQ,0); quti(-1.85,1.06,z+.4,.7,.2,.05,OQT,.01); 
for k in range(5): quti(-1.85-.4+k*.2,1.05,z+.98,.2,.42,.035,QIZIL if k%2 else OQ,0,0,.35)
aylana(-1.85,1.55,z+1.05,[(.62,0),(.4,.3),(.08,.62),(0,.66)],QIZIL,8,silliq=False); shar(-1.85,1.55,z+1.74,.07,OLTIN,seg=8); tuvak(1.95,1.2,z,1.1)
Z0=z+3.2; OXs,OYs=OX,OY; qism('gildirak',OX,OY+2.05,Z0)
for s in(-.36,.36):
    for a,b,m in((2.04,2.13,OQ),(1.84,1.89,HAVO),(1.02,1.09,SARIQ)): aylana(0,s,0,[(a,-.04),(b,-.04),(b,.04),(a,.04),(a,-.04)],m,56,(math.pi/2,0,0))
    for k in range(16): a=k*math.pi/8; quti(1.04*math.cos(a),s,1.04*math.sin(a)-.025,2.05,.045,.05,OQ,0,0,0,-a); b=a+math.pi/16; quti(1.97*math.cos(b),s,1.97*math.sin(b)-.02,.3,.03,.04,HAVO,0,0,0,-b+.9)
    for k in range(32): a=k*math.pi/16; shar(2.13*math.cos(a),s*1.15,2.13*math.sin(a),.042,LAMPA,seg=6)
for k in range(8): a=k*math.pi/4; sil(2.08*math.cos(a),.4,2.08*math.sin(a),.035,.8,QORA,.035,8,(math.pi/2,0,0))
sil(0,.55,0,.2,1.1,QIZIL,.2,20,(math.pi/2,0,0))
for s in(1,-1): aylana(0,-.5,0,[(.0,.1),(.34,.06),(.36,0),(0,0)],OLTIN,24,(math.pi/2,0,0)) if s>0 else None
for k in range(8): a=k*math.pi/4+.39; shar(.24*math.cos(a),-.6,.24*math.sin(a),.04,QIZIL,seg=6)
for k,m in enumerate((QIZIL,SARIQ,YASHIL,HAVO)):
    qism(f'savat{k}',-30-k*2,-24,1); aylana(0,0,-.8,[(0,0),(.2,0),(.33,.1),(.36,.34),(.4,.36),(.4,.4),(.34,.4),(.3,.12),(0,.1)],m,18); aylana(0,0,-.55,[(.352,0),(.366,.03),(.366,.07)],OQ,18)
    aylana(0,0,-.05,[(.42,0),(.43,.03),(.26,.13),(.06,.2),(0,.24)],m,18); aylana(0,0,-.055,[(.0,0),(.42,0)],OQ,18)
    for i in range(4): a=i*math.pi/2+.78; sil(.32*math.cos(a),.32*math.sin(a),-.44,.018,.42,OQ,.018,6)
QISM='yer'; OZ=0; OX,OY=OXs,OYs
# 12. Reyting: shon-sharaf ayvoni
joy('reyting'); aylana(0,2.2,0,[(2.3,0),(2.3,.12),(2.15,.12),(2.15,.24),(2.0,.24),(2.0,.36),(0,.36)],MARMAR,48)
for k in range(9): a=math.pi*k/8*1.16-.08*math.pi; ustun(1.72*math.cos(a),2.2+1.72*math.sin(a),.36,.105,2.45)
aylana(0,2.2,2.81,[(1.5,0),(1.86,0),(1.86,.16),(1.95,.2),(1.95,.28),(2.05,.32),(2.05,.4),(1.5,.4),(1.5,0)],OQT,48); aylana(0,2.2,2.84,[(1.87,0),(1.875,.1)],HOSHIYA,48)
for k in range(30): a=2*math.pi*k/30; quti(1.93*math.cos(a),2.2+1.93*math.sin(a),2.99,.07,.07,.07,OQT,0)
aylana(0,2.6,3.2,[(1.95*.8,0),(1.5,.2),(1.42,.24)],OQT,40,(0,0,0)) if False else None
for x,h,m,t in((-.98,.62,mat('#cdd5e0',.3,.5,.06),'2'),(0,1.0,OLTIN,'1'),(.98,.42,mat('#c98249',.35,.5,.06),'3')): quti(x,1.75,.36,.94,.95,h,MARMAR,.02); quti(x,1.75,.36,1.0,1.0,.1,OQT,.015); quti(x,1.75,.36+h,1.02,1.02,.09,m,.02); yozuv(t,x,1.26,.36+h*.55,.44,KOK,.012)
def kubok(x,y,z,k,m):
    quti(x,y,z,.62*k,.62*k,.16*k,YONG,.02); z+=.16*k
    aylana(x,y,z,[(0,0),(.3*k,0),(.3*k,.05*k),(.16*k,.14*k),(.08*k,.28*k),(.12*k,.36*k),(.08*k,.42*k),(.09*k,.52*k),(.24*k,.64*k),(.44*k,.88*k),(.5*k,1.2*k),(.53*k,1.42*k),(.58*k,1.45*k),(.58*k,1.5*k),(.5*k,1.5*k),(.4*k,1.05*k),(0,.8*k)],m,34)
    for s in(-1,1):
        for i in range(13): a=-1.35+i*.225; shar(x+s*(.5*k+.24*k*math.cos(a)),y,z+(1.08+.27*math.sin(a))*k,.045*k,m,seg=8)
kubok(0,1.75,1.45,1.05,OLTIN); kubok(-.98,1.75,1.07,.6,mat('#cdd5e0',.3,.5,.06)); kubok(.98,1.75,.87,.52,mat('#c98249',.35,.5,.06))
def yulduzcha(x,y,z,r,m): plita([((r if i%2==0 else r*.42)*math.sin(i*math.pi/5),(r if i%2==0 else r*.42)*math.cos(i*math.pi/5)) for i in range(10)],y,.06,m,x,z)
yulduzcha(0,1.18,2.62,.22,QIZIL)
for x in(-1.9,1.9): tuvak(x,.55,0,1.3)
# 13. Sovg'alar do'koni
joy('sovga'); z=poy(4.2,3.0,.24,1.95,1.3,2); DEV2=mat('#f5e6da',.8,0,.06)
quti(0,2.35,z,3.4,2.0,2.1,DEV2,.01); quti(0,1.34,z,3.5,.12,.38,MARMAR,.015)
for x in(-1.68,-.52,.52,1.68): quti(x,1.31,z,.18,.12,2.1,QIZIL,.015); quti(x,1.29,z+1.86,.26,.18,.12,OLTIN,.01)
for s in(-1,1):
    quti(s*1.1,1.35,z+.42,.92,.05,1.1,ILIQ,0); panjara(s*1.1,1.31,z+.42,.92,1.1,OQT,3,2); quti(s*1.1,1.26,z+.36,1.0,.2,.06,OQT,.01)
    for k in range(7):
        m=QIZIL if k%2==0 else OQ; X=s*1.1-.54+k*.18; v=[(X-.09,.78,z+1.42),(X+.09,.78,z+1.42),(X+.09,1.32,z+1.78),(X-.09,1.32,z+1.78),(X-.09,.78,z+1.3),(X+.09,.78,z+1.3),(X,.78,z+1.23)]; me=bpy.data.meshes.new('s'); me.from_pydata(v,[],[(0,1,2,3),(4,5,1,0),(4,6,5)]); uvquti(me); obj(me,m)
def sovga(x,y,z,a,h,m,b,rr=0):
    def f():
        quti(0,0,0,a,a,h,m,.02); quti(0,0,h,a+.07,a+.07,a*.15,m,.02); quti(0,0,-.0,a*.17,a+.05,h+.01,b,0); quti(0,0,0,a+.05,a*.17,h+.01,b,0); quti(0,0,h,a*.17,a+.1,a*.165,b,.005); quti(0,0,h,a+.1,a*.17,a*.165,b,.005)
        for q in(-1,1):
            for i in range(9): t=i/9*2*math.pi; o=shar(q*(a*.2-a*.16*math.cos(t)),0,h+a*(.27+.12*math.sin(t)),a*.055,b,1,1.7,1,8)
            quti(q*a*.2,-a*.1,h+a*.15,a*.3,a*.09,.02,b,0,q*.5)
        shar(0,0,h+a*.24,a*.075,b,seg=10)
    joyla(x,y,z,rr,f)
for x,m,b in((-1.32,HAVO,OQ),(-.92,SARIQ,QIZIL),(.92,YASHIL,OQ),(1.32,PUSHTI,SARIQ)): sovga(x,1.05,z,.3,.27,m,b,.2)
eshik(0,1.36,z,.72,1.35,mat('#1e5a45',.5)); quti(0,1.33,z+1.37,.76,.06,.24,ILIQ,0); karniz(0,2.35,z+2.1,3.45,2.0); quti(0,2.35,z+2.3,3.6,2.15,.1,TERRA,.01); sovga(0,2.3,z+2.4,1.45,1.05,QIZIL,OLTIN,.12); sovga(-1.2,1.85,z+2.4,.55,.45,HAVO,OQ,-.2); sovga(1.18,1.8,z+2.4,.6,.5,YASHIL,SARIQ,.25)
for s in(-1,1): fonus(s*.52,1.22,z+1.55); tuvak(s*1.75,.55,z-.24,1.15)
# --- atrof
OX=OY=0; QISM='yer'
def band(x,y,r):
    if yolgacha(x,y)<1.15+r*.5: return True
    for k,(a,b) in JOY.items():
        if a-3.0-r*.4<x<a+3.0+r*.4 and b-1.2<y<b+4.3+r*.4: return True
    return False
def ichida(x,y,k): a=math.atan2(y/RY,x/RX); return (x/RX)**2+(y/RY)**2<(chet(a)*k)**2
random.seed(5); ekildi=[]
for _ in range(1400):
    x,y=random.uniform(-RX,RX),random.uniform(-RY,RY); r=random.choice((.75,.9,1.05))
    if not ichida(x,y,.9) or band(x,y,.9) or any((x-a)**2+(y-b)**2<1.5 for a,b in ekildi): continue
    if y<-10.8 and random.random()<.75: continue
    ekildi.append((x,y)); daraxt(x,y,r*1.05)
for _ in range(170):
    x,y=random.uniform(-RX,RX),random.uniform(-RY,RY)
    if ichida(x,y,.9) and not band(x,y,.1): random.choice((lambda:buta(x,y,random.uniform(.18,.34)),lambda:gulzor(x,y,.9,.6,7)))()
for _ in range(900): # maysa tutamlari va siyrak gullar
    x,y=random.uniform(-RX,RX),random.uniform(-RY,RY)
    if ichida(x,y,.86) and yolgacha(x,y)>1.05 and not any(a-3<x<a+3 and b-.6<y<b+4.2 for a,b in JOY.values()): osim(random.choice(('o0','o1','o2')) if random.random()<.88 else random.choice(('g0','g1','g2','g3','g4')),x,y,0,random.uniform(.5,.95))
for i in range(16,len(IZ)-6,22):
    p,q=IZ[i],IZ[i+1]; d=(q-p).normalized(); s=1 if i//22%2 else -1; x,y=p.x-d.y*1.15*s,p.y+d.x*1.15*s
    if not any(a-2.6<x<a+2.6 and b-.3<y<b+4 for a,b in JOY.values()): chiroq(x,y)
for x,y,r in((-6.2,-10.95,math.pi),(3.2,-11.1,math.pi),(6.3,-2.75,math.pi),(-6.2,-2.8,math.pi),(-1,5.6,math.pi),(9,5.6,math.pi)): orindiq(x,y,r)
sil(12.6,6.8,-.02,1.35,.06,TOSH,1.35,36)
# qayiq to'xtash joyi: yo'lning boshi
for k in range(9): quti(-15.6-k*.36,-10.25,.02,.32,1.5,.08,YOGOCH,.015)
for x in(-15.7,-17,-18.4):
    for y in(-10.95,-9.55): sil(x,y,-1.2,.09,1.75,YONG,.08,10)
for _ in range(26): # sohil toshlari
    a=random.uniform(0,6.28); k=random.uniform(.985,1.06)*chet(a); x,y=RX*k*math.cos(a),RY*k*math.sin(a)
    if x<-14.5 and -12<y<-8.5: continue
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=random.uniform(.18,.5))
    for v in bm.verts: v.co*=1+.4*noise.noise(v.co*3+Vector((a,0,0))); v.co.z*=.65
    me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); uvquti(me); obj(me,mat('#8f8b84',.9,0,.25),x,y,-.35)
# qirg'oq: soyabonlar, sochiq, qum qal'a, yelkanli qayiq
def soyabon(x,y,m,rr): 
    sil(x,y,0,.03,1.3,OQT,.03,8)
    for k in range(8):
        a=k*math.pi/4; v=[(0,0,.34),(.8*math.cos(a),.8*math.sin(a),0),(.8*math.cos(a+math.pi/4),.8*math.sin(a+math.pi/4),0)]; me=bpy.data.meshes.new('s'); me.from_pydata(v,[],[(0,1,2)]); uvquti(me); obj(me,m if k%2 else OQ,x,y,1.12)
    shar(x,y,1.5,.05,OLTIN,seg=8); quti(x+.75,y-.1,0,.5,1.1,.03,ADRAS,.01,rr); quti(x-.7,y+.05,0,.42,.95,.12,YOGOCH,.02,rr); quti(x-.7+.42*math.sin(rr)*-1,y+.42,.1,.42,.4,.06,YOGOCH,.02,rr,.7)
soyabon(-8.6,-12.0,QIZIL,.15); soyabon(-5.3,-12.6,HAVO,-.1); soyabon(7.6,-11.9,SARIQ,.1)
QUM=mat('#dcc18a',.95,0,.12); quti(-1.2,-13,-.05,1.0,.8,.3,QUM,.03)
for a,b in((-.5,-.4),(.5,-.4),(.5,.4),(-.5,.4),(0,0)): sil(-1.2+a,-13+b,0,.17,.42 if a else .72,QUM,.15,12); aylana(-1.2+a,-13+b,.42 if a else .72,[(.19,0),(0,.2)],QUM,12)
shar(3.4,-12.4,.2,.2,QIZIL,seg=14)
v=[];f=[]; n=12
for i in range(n+1):
    t=i/n; X=-1.5+3*t; w=.55*(1-abs(2*t-1)**2.4)**.7+.01; v+=[(X,-w,.42+.18*abs(2*t-1)**2),(X,-w*.6,-.05),(X,w*.6,-.05),(X,w,.42+.18*abs(2*t-1)**2)]
for i in range(n):
    a=4*i; f+=[(a+k,a+k+1,a+k+5,a+k+4) for k in range(3)]
me=bpy.data.meshes.new('q'); me.from_pydata(v,[],f); uvquti(me); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); QX,QY=-16.6,-12.4; obj(me,YONG,QX,QY,-.5,silliq=True)
quti(QX,QY,-.22,2.3,.8,.06,YOGOCH,.01); quti(QX-.5,QY,-.1,.22,.95,.06,YOGOCH,.01); quti(QX+.5,QY,-.1,.22,.95,.06,YOGOCH,.01); sil(QX+.1,QY,-.2,.045,2.9,YONG,.03,8)
for pts,m in(([(-.05,.35),(-1.2,.45),(-.05,2.7)],OQ),([(.1,.35),(1.25,.4),(.1,2.4)],QIZIL)): plita(pts,QY-.01,.02,m,QX+.1,-.2)
# --- bola (o'yinchi): qismlari alohida, saytda yuradi
TERI=mat('#f0b88e',.6,0,.04); FORMA=mat('#1f4fa3',.7,0,.05); SHIM=mat('#1c2742',.75,0,.05); ETIK=mat('#2a1c16',.5)
qism('tana',0,-24,0); aylana(0,0,.36,[(0,0),(.15,0),(.19,.06),(.185,.3),(.13,.42),(.06,.46)],FORMA,18); quti(0,-.165,.5,.09,.05,.26,OQ,.01); quti(0,-.195,.46,.045,.03,.26,QIZIL,.01); sil(0,0,.8,.055,.08,TERI,.055,10)
shar(0,0,1.05,.225,TERI,1,.95,1,22); shar(0,.035,1.085,.232,mat('#3a2416',.75),1,.95,.92,20); shar(0,-.2,1.03,.035,TERI,seg=8)
for s in(-1,1): shar(s*.082,-.2,1.075,.034,QORA,.8,.5,1.1,10); shar(s*.225,0,1.04,.045,TERI,.5,1,1,8); quti(s*.085,-.212,1.135,.07,.02,.016,mat('#2b1a12',.7),0)
quti(0,-.212,.965,.075,.02,.014,mat('#a83c34',.6),0)
aylana(0,.02,1.2,[(.205,-.02),(.212,.085),(.185,.135),(0,.15)],rasm('doppi',1.5,4.6,.8),28)
quti(0,.2,.42,.3,.17,.36,QIZIL,.05); quti(0,.29,.46,.2,.06,.17,SARIQ,.03)
for q,s in(('qolch',-1),('qolo',1)): qism(q,3+s,-24,1); aylana(0,0,0,[(0,-.36),(.035,-.35),(.05,-.3),(.065,-.05),(.05,.03),(0,.045)],FORMA,12); shar(0,0,-.37,.05,TERI,seg=10)
for s,q in enumerate(('oyoqch','oyoqo')): qism(q,6+s,-24,1); aylana(0,0,0,[(0,-.33),(.055,-.33),(.075,0),(.05,.05),(0,.05)],SHIM,12); quti(0,-.03,-.39,.11,.2,.08,ETIK,.03)

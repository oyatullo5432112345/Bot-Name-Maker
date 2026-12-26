import sys
from PIL import Image,ImageDraw,ImageFont
import random; random.seed(2); F='/usr/share/fonts/truetype/freefont/FreeSerif%s.ttf'
im=Image.new('RGB',(1600,1100),(238,226,200)); d=ImageDraw.Draw(im); f=ImageFont.truetype(F%'',30); b=ImageFont.truetype(F%'BoldItalic',54)
S="Odami ersang demagil odami, onikim yo'q xalq g'amidin g'ami. ".split()  # Alisher Navoiy
for s in (0,1):
    x0=110+s*800; y=120
    if s==0:
        d.text((x0+290,y),"Alisher Navoiy",font=b,fill=(120,30,25),anchor='mm'); y+=60; d.line((x0+150,y,x0+430,y),fill=(150,110,50),width=4); y+=50; d.text((x0,y),"O",font=ImageFont.truetype(F%'Bold',120),fill=(120,30,25))
    i=0
    while y<960:
        x=x0+(110 if s==0 and y<330 else 0); 
        while True:
            w=S[i%len(S)]; l=d.textlength(w+' ',font=f)
            if x+l>x0+590: break
            d.text((x,y),w,font=f,fill=(48,38,30)); x+=l; i+=1
        y+=40+(26 if random.random()<.12 else 0)
    d.text((x0+290,1010),str(24+s),font=f,fill=(90,70,50),anchor='mm')
g=Image.new('L',(1600,1),0)
for x in range(1600): g.putpixel((x,0),int(max(0,1-abs(x-800)/90)*110))
im=Image.composite(Image.new('RGB',im.size,(120,95,65)),im,g.resize(im.size)); im.save(sys.argv[1])

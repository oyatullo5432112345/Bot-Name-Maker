from PIL import Image,ImageDraw,ImageEnhance
im=Image.open('muhr.png').convert('RGBA');W,H=im.size;k=W/990
a=im.getchannel('A');d=ImageDraw.Draw(a)
for f in(lambda x:x,lambda x:990-x):
    d.polygon([(f(x)*k,y*k) for x,y in((60,1120),(119,1120),(236,1068),(325,1165),(420,1165),(420,1232),(60,1232))],fill=0)
rgb=ImageEnhance.Color(im.convert('RGB')).enhance(1.45);rgb=ImageEnhance.Contrast(rgb).enhance(1.12)
rgb.putalpha(a);rgb.resize((534,int(534*H/W)),Image.LANCZOS).save('scripts/sertifikat/muhr.webp',quality=92)

"""Cuts a sheet of icons on a magenta background and writes them into libs/web/itemIconsData.ts.
  python apps/game-world3d/tools/cut-icons.py <sheet.png> <repo folder> [columns rows id,id,...]
Needs Pillow and numpy. The icons are painted by an image AI; this script only cuts and finishes them."""
import sys,io,base64,re,os
from PIL import Image,ImageFilter,ImageEnhance
import numpy as np
src,root=sys.argv[1:3]; C,R=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>5 else (5,4)
ids=(sys.argv[5] if len(sys.argv)>5 else 'wood,stone,fiber,rope,tablet,axe,plank,cutstone,bark,iron_ore,copper_ore,coal,iron_ingot,copper_ingot,clay,brick,flax,cloth,resin,tar').split(',')
a=np.array(Image.open(src).convert('RGB')).astype(float); r,g,b=a[...,0],a[...,1],a[...,2]
# part de magenta : rouge et bleu forts, vert faible
m=np.clip((np.minimum(r,b)-g-22)/150,0,1); al=1-m
rgb=np.where(al[...,None]>0.02,(a-m[...,None]*np.array([255,0,255]))/np.maximum(al,0.05)[...,None],0)
# le reste de rose sur les bords
bord=np.array(Image.fromarray((al*255).astype('uint8')).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(3))).astype(float)/255<0.97
over=np.maximum(0,np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1])*bord; rgb[...,0]-=over; rgb[...,2]-=over; al=np.clip((al-0.12)/0.86,0,1)
im=Image.fromarray(np.dstack([np.clip(rgb,0,255),al*255]).astype('uint8'),'RGBA')
def finition(o):
    """La meme pour toutes : ombres profondes, lumieres nettes, couleurs denses, bord assombri, petit et net."""
    al=o.split()[3]; c=np.array(o.convert('RGB')).astype(float)/255
    l=(c*[0.299,0.587,0.114]).sum(-1,keepdims=True); m=l[np.array(al)>128].mean() if (np.array(al)>128).any() else .5
    k=np.clip((l-m*0.92)*1.55+m*0.86,0,1); c=np.clip(c*(k+0.02)/(l+0.02),0,1)
    g=(c*[0.299,0.587,0.114]).sum(-1,keepdims=True); c=np.clip(g+(c-g)*1.18,0,1)
    # le volume : la lumiere vient d'en haut a gauche
    h,w=l.shape[:2]; yy,xx=np.mgrid[0:h,0:w]; c*=(1.14-0.34*((xx/w)*0.45+(yy/h)*0.55))[...,None]
    # le trait dessine du bord se fond dans une ombre
    a2=np.array(al.filter(ImageFilter.GaussianBlur(w/70))).astype(float)/255; c*=(0.55+0.45*np.clip((a2-0.5)*2.4,0,1))[...,None]
    r=Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).filter(ImageFilter.UnsharpMask(w/90,110,2)); r.putalpha(al); return r
W,H=im.size; f=root+'/libs/web/itemIconsData.ts'; old={}
if os.path.exists(f): old=dict(re.findall(r'^  (\w+): "([^"]+)",$',open(f,encoding='utf8').read(),re.M))
for n,i in enumerate(ids):
    x,y=n%C,n//C; c=im.crop((round(W*x/C),round(H*y/R),round(W*(x+1)/C),round(H*(y+1)/R))); bb=c.split()[3].point(lambda v:255 if v>40 else 0).getbbox(); c=c.crop(bb)
    c=c.resize((c.width*2,c.height*2),Image.LANCZOS); c=finition(c); s=max(c.size)*1.01; o=Image.new('RGBA',(round(s),)*2); o.paste(c,(round((s-c.width)/2),round((s-c.height)/2))); o=o.resize((112,112),Image.LANCZOS)
    q=io.BytesIO(); o.save(q,'WEBP',quality=90); old[i]='data:image/webp;base64,'+base64.b64encode(q.getvalue()).decode()
open(f,'w',encoding='utf8',newline='\n').write('/** The items\' pictures (painted by Gemini for this game, cut by apps/game-world3d/tools/cut-icons.py): do not edit by hand. */\nexport const ITEM_PICTURES: Record<string, string> = {\n'+''.join(f'  {k}: "{v}",\n' for k,v in old.items())+'};\n')
print(len(old),'icones',os.path.getsize(f)//1024,'Ko')

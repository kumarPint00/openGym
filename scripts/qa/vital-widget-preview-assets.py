"""Generate synthetic launcher-only VITAL widget preview art via Pillow.
No example data is used by live widgets. Run from the repository."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import os
root=Path(__file__).resolve().parents[2]/'frontend/android/app/src/main/res'
folder=root/'drawable-nodpi';folder.mkdir(exist_ok=True)
FONT=os.getenv('VITAL_PREVIEW_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
BOLD=os.getenv('VITAL_PREVIEW_BOLD','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
bg='#151719';green='#a3e635';fg='#f4f4f4';muted='#95999e';line='#2d3033';orange='#ffa726'
def font(n,b=False):return ImageFont.truetype(BOLD if b else FONT,n)
def text(d,p,s,n=20,b=False,fill=fg,anchor=None):d.text(p,s,font=font(n,b),fill=fill,anchor=anchor)
def canvas(w,h):
 im=Image.new('RGBA',(w,h),(0,0,0,0));d=ImageDraw.Draw(im);d.rounded_rectangle((0,0,w-1,h-1),radius=28,fill=bg);return im,d
def cal(d,x,y,w,h,dots=False):
 dx=w/7;dy=(h-25)/6
 for i,j in enumerate('MTWTFSS'):text(d,(x+(i+.5)*dx,y),j,15,fill=muted,anchor='mt')
 done={1,5,7,11,14,16,19,23,25,27}
 for day in range(1,32):
  idx=day;px=x+(idx%7+.5)*dx;py=y+31+(idx//7+.4)*dy;r=min(dx,dy)*.36  # December 2026 starts Tuesday
  if day in done or dots:d.ellipse((px-r,py-r,px+r,py+r),fill=green if day in done else line)
  if dots and day in done:d.line((px-r*.4,py,px-r*.05,py+r*.35,px+r*.48,py-r*.45),fill=bg,width=3)
  if not dots:text(d,(px,py),str(day),14,day in done,bg if day in done else fg,'mm')
def save(im,k):im.save(folder/f'vital_widget_preview_{k}.png')
im,d=canvas(360,145);text(d,(22,18),'Week streak',18,False,muted);text(d,(22,62),'5',48,True,orange);text(d,(328,98),'WEEKS',16,True,muted,'rm');save(im,'streak')
for k,dots,w in [('calendar',False,340),('streak_calendar',True,460)]:
 im,d=canvas(w,280);text(d,(18,14),'December',24,True)
 if dots:text(d,(w-20,17),'5 weeks',18,True,orange,'rt')
 cal(d,12,49,w-24,216,dots);save(im,k)
im,d=canvas(580,270);text(d,(290,16),'WEEKLY PROGRESS',23,True,anchor='mt')
for i,(v,l,x) in enumerate([('3','Workouts','+1'),('2h 20m','Duration','+40 min'),('20,332 kg','Volume','+302 kg')]):
 px=97+i*193;text(d,(px,94),v,25,True,anchor='mm');text(d,(px,127),l,18,fill=muted,anchor='mm');text(d,(px,159),x,16,fill=muted,anchor='mm')
d.rounded_rectangle((18,199,562,253),radius=15,fill=green);text(d,(290,225),'Start Workout',20,True,bg,'mm');save(im,'weekly')
im,d=canvas(580,270);text(d,(18,14),'December',24,True);cal(d,8,49,300,212)
for i,(v,l,x) in enumerate([('10','Workouts','+2'),('7h 3m','Duration','+1h 5m'),('58,941 kg','Volume','+900 kg')]):
 py=38+i*73;text(d,(325,py),v,24,True);text(d,(325,py+27),l,14,fill=muted);text(d,(559,py+29),x,14,fill=muted,anchor='rt')
save(im,'monthly')

#!/usr/bin/env python3
"""Draws the clothes for familiars: hats and scarves in art/painted/wear.svg, and lenses in wear-lens.svg.

    python3 art/wear.py
    python3 art/paint.py wear wear-lens

Each piece also needs an entry in src/profile/outfit.ts. Where they sit on each familiar is in WizardRoom/fits.ts.
Hats stand on (32,52) with a brim about 48 wide. Things for the neck hang from (32,20), about 52 wide. Lenses are 44 wide around (32,32)."""
import math
from pathlib import Path
def T(t,d,fill,**k):
    k={a.replace('_','-'):v for a,v in k.items()}
    return f'    <path t="{t}" fill="{fill}" '+' '.join(f'{a}="{v}"' for a,v in k.items())+f' d="{d}" />'
def C(d,fill,far=None,**k):
    if far:k['far']=far
    return T('cel',d,fill,**k)
def S(d,size,fill,**k): return T('stroke',d,fill,**{'size':size,'rim':0,'ink':0,**k})
def ring(x,y,r): return f'M{x} {y-r}a{r} {r} 0 1 0 .1 0Z'
def star(x,y,r,q=.45,n=5,turn=0): return 'M'+'L'.join(f'{x+(r if i%2==0 else r*q)*math.sin(turn+i*math.pi/n):.1f} {y-(r if i%2==0 else r*q)*math.cos(turn+i*math.pi/n):.1f}' for i in range(2*n))+'Z'
def heart(x,y,s): return f'M{x} {y+s}C{x-1.5*s} {y} {x-1.1*s} {y-s} {x-.5*s} {y-s}Q{x-.1*s} {y-s} {x} {y-.5*s}Q{x+.1*s} {y-s} {x+.5*s} {y-s}C{x+1.1*s} {y-s} {x+1.5*s} {y} {x} {y+s}Z'
GOLD=dict(lit=.8,sun=-70,glint='#fffbe0',dark=.9,ink=.8)
def gold(d,**k): return C(d,'#ffd45c','#c06c18',**{**GOLD,**k})
P={}
BRIM='M4 51Q14 42 32 42Q50 42 60 51Q50 60 32 60Q14 60 4 51Z'
# ── Hats ──
P['pointy']=[C(BRIM,'#7a48c8','#38186c',a=90,lit=1.1,sun=-90,glint='#d8a8ff',dark=1.4,cool='#58c8ff',coolsun=170,coolwide=1),
 C('M15 50Q23 34 25 20Q28 6 42 4Q53 3 57 13Q48 11 44 18Q45 36 49 50Q32 57 15 50Z','#8c58dc','#3c1c78',a=70,lit=1.3,sun=-20,glint='#e8b8ff',dark=1.6,cool='#58c8ff',coolsun=185,coolwide=1.4),
 S('M27 22Q34 25 43 20',1.6,'#38186c'),S('M29 14Q35 18 43 15',1.3,'#38186c'),
 C('M17.500 43.500Q32 50 47.500 43.500L49 50Q32 57 15 50Z','#ffb43c','#b8541c',a=90,lit=.7,sun=-90,glint='#ffeca0',dark=.7,ink=.8),
 C(star(35,33,6.500),'#ffe890','#e09428',ink=.6,lit=.6,dark=.8)]
P['party']=[C('M14 53Q22 28 33 8Q43 28 50 53Q32 60 14 53Z','#38c8d8','#1c5cac',a=80,lit=1.3,sun=-10,glint='#d8ffff',dark=1.6,cool='#a0f0ff',coolsun=185,coolwide=1),
 *[C(d,'#ff74b0','#b82c78',ink=0,lit=0,dark=0) for d in ('M27 19.500Q33 23 39 18L42.500 25Q33 32 24 26Z','M20 36Q33 43 45.500 33L48 41.500Q33 51 17 44.500Z')],
 *[C(ring(x,y,1.900),'#fff0a0','#ffc848',ink=0,lit=0,dark=0) for x,y in ((26,32.500),(37,32),(22,50),(33,53),(43,49))],
 *[C(star(33,11,8.500,.5,8),'#fff080','#ff9c38',ink=.9,lit=.7,dark=.8)]]
P['toadstool']=[C('M20 46Q32 42 44 46L43 56Q32 60 21 56Z','#fff0d8','#d0a088',a=0,lit=0,dark=1.4),
 C('M3 45Q4 16 32 13Q60 16 61 45Q58 51 32 51Q6 51 3 45Z','#ff5a48','#a01438',a=80,lit=1.700,sun=-60,glint='#ffd0b8',dark=2.200,cool='#ff9cc8',coolsun=185,coolwide=1),
 *[C(d,'#fffcf0','#f0c8b0',ink=.5,lit=0,dark=.8) for d in ('M25 22Q31 17 37 22Q39 29 32 31Q24 30 25 22Z','M9 36Q12 29 18 32Q20 39 14 42Q9 42 9 36Z','M44 34Q50 29 54 35Q55 42 49 43Q43 41 44 34Z','M27 41Q32 38 37 41Q37 46 32 46.500Q27 46 27 41Z','M44 20Q48 21 49 25Q45 26 43 23Z','M14 24Q16 20 20 20Q19 25 15 27Z')]]
P['top']=[C(BRIM,'#4c3c78','#181028',a=90,lit=1.200,sun=-90,glint='#b8a0f0',dark=1.200,cool='#58c8ff',coolsun=175,coolwide=1),
 C('M17 49Q18 30 13 13Q32 6 51 13Q46 30 47 49Q32 55 17 49Z','#4a3878','#1c1230',a=20,lit=1.500,sun=-10,glint='#c8a8f0',dark=0,cool='#58c8ff',coolsun=185,coolwide=1.600),
 C('M13 13Q32 5 51 13Q32 20 13 13Z','#6a54a4','#382860',lit=.6,sun=-90,glint='#c8b0ff',dark=0,ink=.9),
 C('M17.300 38Q32 44 46.700 38L47 49Q32 55 17 49Z','#e83c60','#841038',a=90,lit=.8,sun=-90,glint='#ffb0b8',dark=.8,ink=.8),
 C('M41 38Q43 18 55 8Q60 20 47 42Z','#58e0c0','#187878',a=100,lit=1,sun=0,glint='#d8fff0',dark=1,ink=.9),S('M44 40Q49 24 54 13',1.100,'#0c5058')]
def flower(x,y,r,a,b,c='#ffe070'):
    return [C(f'M{x+r*.55*math.cos(t):.1f} {y+r*.55*math.sin(t)-r*.55:.1f}a{r*.55:.2f} {r*.55:.2f} 0 1 0 .1 0Z',a,b,ink=.7,lit=.5,dark=.6) for t in [i*2*math.pi/5-math.pi/2 for i in range(5)]]+[C(ring(x,y,r*.38),c,'#e08c28',ink=.45,lit=0,dark=.4)]
def lf(x,y,dx,dy,w=3,a='#8ce048',b='#1c7848'):
    l=math.hypot(dx,dy);nx,ny=-dy/l*w,dx/l*w
    return C(f'M{x} {y}Q{x+dx*.4+nx:.1f} {y+dy*.4+ny:.1f} {x+dx} {y+dy}Q{x+dx*.4-nx:.1f} {y+dy*.4-ny:.1f} {x} {y}Z',a,b,a=round(math.degrees(math.atan2(dy,dx))),ink=.8,lit=.6,dark=.7,glint='#f0ffb0')
P['flowers']=[*[lf(*v) for v in ((8,46,-5,-9),(18,44,-4,-12),(26,43,1,-13),(38,43,2,-13),(46,44,5,-11),(56,46,5,-9),(14,50,-8,4),(50,50,8,4),(24,54,-4,6),(40,54,4,6))],
 C('M5 45Q32 58 59 45L58 52Q32 64 6 52Z','#58b048','#1c5c40',a=90,lit=.7,sun=-90,glint='#d8ff90',dark=.8),
 *flower(10,46,7,'#c8a0ff','#7848c8'),*flower(54,46,7,'#8cdcff','#3c78d8'),*flower(21,49,7.500,'#fff4f8','#e0a8d0','#ffc848'),*flower(43,49,7.500,'#fff0a0','#f0a030','#e87038'),*flower(32,49,10,'#ff9cc8','#d83c88')]
P['acorn']=[C('M32 22Q29 12 35 5L41 8Q36 14 37 22Z','#b87838','#5c2c18',a=0,lit=.9,sun=0,glint='#ffd890',dark=.9),
 C('M5 47Q6 21 32 19Q58 21 59 47Q56 56 32 56Q8 56 5 47Z','#c88038','#5c2810',a=80,lit=1.600,sun=-50,glint='#ffdc98',dark=2),
 *[S(d,1.500,'#5c2810') for d in ('M12 34Q24 44 30 55','M20 25Q36 36 44 54','M33 21Q48 30 55 44','M52 34Q40 44 34 55','M44 25Q28 36 20 54','M31 21Q16 30 9 44')],
 lf(39,20,14,-6,4,'#ffb040','#c04c18')]
P['captain']=[C('M4 47Q8 26 18 25Q24 25 26 18Q28 12 34 12Q40 12 42 18Q44 24 50 26Q59 29 60 48Q46 55 32 55Q18 55 4 47Z','#3c4c8c','#141838',a=80,lit=1.600,sun=-60,glint='#a0c0ff',dark=1.800,cool='#58c8ff',coolsun=185,coolwide=1.200),
 T('stroke','M6 47Q9 29 19 28Q27 27 28.500 19Q34 11.500 40 20Q42 26 49 29Q56 32 58 47','#ffd45c',size=2,rim=0,ink=.5,round=1),
 C('M4 46Q32 57 60 46L58 53Q32 63 6 53Z','#5c70b8','#202858',a=90,lit=.9,sun=-90,glint='#c0d8ff',dark=.8),
 C('M25 34Q25 26 34 26Q43 26 43 34Q43 38 40 39.500L39.500 44Q34 46 28.500 44L28 39.500Q25 38 25 34Z','#fff8e8','#d0b0a0',a=80,ink=.8,lit=0,dark=1),
 *[T('flat',ring(x,34.500,2.400),'#1c1230') for x in (30.300,37.700)],T('flat','M34 37L32.500 40L35.500 40Z','#1c1230')]
P['nightcap']=[C('M12 48Q12 22 28 13Q46 5 57 24Q61 32 58 40L53 39Q53 28 46 25Q48 36 51 48Q32 55 12 48Z','#4870d8','#202878',a=70,lit=1.500,sun=-60,glint='#b8dcff',dark=1.800,cool='#70e0ff',coolsun=185,coolwide=1.200),
 S('M45 25Q41 21 36 20',1.500,'#202878'),
 C('M27 27A8 8 0 1 0 38 36A6.500 6.500 0 1 1 27 27Z','#ffec98','#f0a838',ink=.5,lit=.4,dark=.6),*[C(star(x,y,r),'#fff4c0','#ffc850',ink=0,lit=0,dark=0) for x,y,r in ((40,28,2.600),(20,38,2.400),(34,17,2.200),(43,40,2.200))],
 C('M7 47Q6 42 11 43Q32 50 53 43Q58 42 57 47Q58 54 52 55Q32 62 12 55Q6 54 7 47Z','#fffaff','#c0b0e8',a=90,lit=0,dark=1.500),
 C('M55.500 37Q61 36 62 41.500Q62 47.500 56 48Q50 47.500 50 42.500Q50.500 37.500 55.500 37Z','#fffaff','#c0b0e8',a=70,lit=0,dark=1.200)]
P['cauldron']=[C('M9 50Q3 20 32 14Q61 20 55 50Q32 57 9 50Z','#5c5880','#1c1830',a=60,lit=1.700,sun=-50,glint='#d8d0ff',dark=2.200,cool='#50e8b0',coolsun=185,coolwide=1.500),
 *[C(d,'#74709c','#2c2844',lit=.7,dark=.8,ink=.9) for d in ('M17 19L12 9L20 7L25 16Z','M47 19L52 9L44 7L39 16Z')],
 C('M4 48Q32 58 60 48Q62 52 59 55Q32 65 5 55Q2 52 4 48Z','#8480a8','#343050',a=90,lit=1,sun=-90,glint='#e8e0ff',dark=1),
 C('M13 47Q14 40 21 42Q25 34 31 41Q37 36 40 43Q48 40 50 47Q49 50 45 50Q45 57 41 57Q38 57 38 51Q30 53 27 51Q27 55 23.500 55Q20 55 20 50Q14 50 13 47Z','#a0ff58','#28a850',a=80,ink=.8,lit=.8,sun=-80,glint='#f8ffc8',dark=.9),*[C(ring(x,y,r),'#e8ffb0','#58d050',ink=.5,lit=0,dark=.4) for x,y,r in ((35,34,2.400),(28,29,1.700))]]
P['crown']=[C('M8 53L4 22L18 35L20 14L32 31L44 14L46 35L60 22L56 53Q32 61 8 53Z','#ffd45c','#c0601c',a=80,lit=1.300,sun=-60,glint='#fffce0',dark=1.800),
 *[gold(ring(x,y,3.600)) for x,y in ((4.500,21),(20,13),(44,13),(59.500,21))],
 C('M8 46Q32 54 56 46L56 53Q32 61 8 53Z','#ffe890','#d07820',a=90,ink=.8,lit=.7,sun=-90,glint='#fffce8',dark=.8),
 C('M32 35L38 42L32 50L26 42Z','#ff5c88','#a01050',ink=.8,lit=.8,sun=-50,glint='#ffd8e0',dark=1),*[C(ring(x,y,3),a,b,ink=.7,lit=.6,dark=.7,glint='#f0ffff') for x,y,a,b in ((15.500,44,'#58d8ff','#1c60c0'),(48.500,44,'#58d8ff','#1c60c0'))]]
P['fez']=[C('M13 51L18 18Q32 12 46 18L51 51Q32 59 13 51Z','#d83848','#701030',a=50,lit=1.500,sun=-10,glint='#ffa890',dark=1.800,cool='#ff80c0',coolsun=185,coolwide=1.100),
 C('M18 18Q32 11 46 18Q32 25 18 18Z','#f06468','#a02040',ink=.9,lit=.6,sun=-90,glint='#ffd0b8',dark=0),
 C('M32 17Q46 18 50 24L50 36L47 36L47 26Q43 21 32 20Z','#ffd45c','#c06c18',ink=.7,lit=.4,dark=.4),C('M45 34L52 34L54 47L49.500 45L47 48L43.500 45Z','#ffd45c','#c06c18',**GOLD),
 *[T('flat',d,'#3c0c24') for d in (ring(39,46,2),ring(22,46,1.700),ring(29,50,1.200))],
 C('M30 31Q22 23 18.500 28Q19 34 26 34.500Q24 39 27 40Q30 38 30.500 34Z','#ffe8c0','#b89078',a=60,ink=.7,lit=.5,dark=.7),C('M31 31Q37 22 42 26Q42 33 35.500 34Q38 38 35.500 39.500Q32 38 31 34Z','#ffe8c0','#b89078',a=120,ink=.7,lit=.5,dark=.7),
 *[T('flat',ring(x,y,1.100),'#a04868') for x,y in ((23,29),(38,28))],C('M30.500 28Q32.500 29 32 38Q29.500 38 29.500 29Z','#a87860','#5c3440',ink=.5,lit=0,dark=.4)]
# ── Around the neck ──
BAND='M4 11Q32 27 60 11Q63 17 60 24Q32 42 4 24Q1 17 4 11Z'
def scarf(a,b,stripe,sb,glint,extra=(),cool='#ff9cc8',fringe='#ffe8b0'):
    fr=lambda x,y,s:[S(f'M{x+i*3.200} {y+i*s}L{x-.8+i*3.200} {y+5+i*s}',2.600,fringe,ink=.5) for i in range(4)]
    k=dict(lit=1.100,sun=-20,glint=glint,dark=1.500)
    return [*fr(44.500,49,-.9),C('M40 26L42 50L57 46L50 25Z',a,b,a=80,**k),C('M41.300 39.500L54.300 37L56 42.500L41.800 45Z',stripe,sb,ink=0,lit=0,dark=0) if stripe else '',
     *fr(31.500,53,.9),C('M37 27L28.500 52L42.500 56L49 30Z',a,b,a=100,**k),C('M33.300 40L46 43L44.500 48.500L31.300 45.500Z',stripe,sb,ink=0,lit=0,dark=0) if stripe else '',
     C(BAND,a,b,a=90,lit=1.200,sun=-90,glint=glint,dark=1.700,cool=cool,coolsun=175,coolwide=1),
     *([C(d,stripe,sb,ink=0,lit=0,dark=0) for d in ('M9.500 14L16 17L15 30L8 27Z','M24 20L31 20.500L31 33.500L23 32.500Z','M53 15L58 12.500L59.500 24L54 27.500Z')] if stripe else []),
     *extra,C('M36 20Q43 16 50 20Q53 27 49 33Q42 37 36 33Q33 26 36 20Z',a,b,a=70,**k),S('M39 23Q42 27 40 32',1.200,b),S('M46 22Q46 27 45 32',1.200,b)]
P['scarf']=scarf('#f04458','#8c1038','#ffe0a0','#e89848','#ffc0b0')
P['starry']=scarf('#4868e0','#1c1c70',None,None,'#b0d8ff',[C(star(x,y,r),'#fff0a0','#ffb838',ink=.35,lit=0,dark=0) for x,y,r in ((11,21,4.200),(26,27,4.800),(57,20,3.600))],'#70e0ff','#ffd45c')
P['starry'].insert(-3,C(star(38,46.500,4.300),'#fff0a0','#ffb838',ink=.35,lit=0,dark=0))
P['mossy']=scarf('#78c050','#1c5c40','#e8f0a0','#88b848','#e8ffb0',cool='#70ffc8',fringe='#c8e878')
P['bow']=[C('M8 13Q32 26 56 13L56 19Q32 32 8 19Z','#38285c','#181028',a=90,lit=.6,sun=-90,glint='#a890e0',dark=.8,ink=.9),
 C('M31 24Q18 9 7 12Q3 24 8 38Q20 40 31 28Z','#ff5c98','#981458',a=30,lit=1.300,sun=-70,glint='#ffd0e0',dark=1.700),C('M33 24Q46 9 57 12Q61 24 56 38Q44 40 33 28Z','#ff5c98','#981458',a=150,lit=1.300,sun=-70,glint='#ffd0e0',dark=1.700),
 S('M28 25Q19 20 12 20',1.500,'#981458'),S('M28 27Q20 30 13 32',1.500,'#981458'),S('M36 25Q45 20 52 20',1.500,'#981458'),S('M36 27Q44 30 51 32',1.500,'#981458'),
 C('M27 20Q32 17 37 20Q39 26 37 32Q32 35 27 32Q25 26 27 20Z','#ff84b0','#b82468',a=70,lit=.9,sun=-60,glint='#ffe0ec',dark=1.100)]
P['bell']=[C('M4 12Q32 28 60 12Q62 16 60 21Q32 38 4 21Q2 16 4 12Z','#38b8a0','#125068',a=90,lit=1,sun=-90,glint='#c0fff0',dark=1.400,cool='#70e0ff',coolsun=175,coolwide=.9),
 *[gold(ring(x,y,2.200),ink=.5,lit=.4,dark=.5) for x,y in ((10,18.500),(19,22.500),(45,22.500),(54,18.500))],
 C('M32 25Q42 25 43 37Q44 44 48 48Q32 54 16 48Q20 44 21 37Q22 25 32 25Z','#ffd45c','#b85c18',a=60,lit=1.500,sun=-50,glint='#fffce0',dark=1.900),C('M28 50Q32 48 36 50Q37 56 32 57Q27 56 28 50Z','#ffe890','#a85018',lit=.5,dark=.8),S('M20 43Q32 48 44 43',1.500,'#a85018')]
P['boa']=[C(f'M{x} {y-r}'+''.join(f'Q{x+1.25*r*math.sin(t-.3):.1f} {y-1.25*r*math.cos(t-.3):.1f} {x+r*math.sin(t):.1f} {y-r*math.cos(t):.1f}' for t in [i*2*math.pi/9 for i in range(1,10)])+'Z',a,b,a=70,lit=1,sun=-60,glint='#fff0ff',dark=1.300,ink=1) for x,y,r,a,b in
 [(50,54.500,5.500,'#ffa0e0','#a838b8'),(47,46.500,6.500,'#d890ff','#7838c0'),(45,37.500,7.500,'#ffa0e0','#a838b8'),(9,15,6.500,'#ffa0e0','#a838b8'),(55,15,6.500,'#ffa0e0','#a838b8'),(16,21,7.500,'#d890ff','#7838c0'),(48,21,7.500,'#d890ff','#7838c0'),(23,25,8,'#ffa0e0','#a838b8'),(42,26,8,'#ffa0e0','#a838b8'),(32,28,8.500,'#d890ff','#7838c0')]]
# ── Lenses ──
L={}
def frame(shape,inner,a,b,glint,glass,gb,op,extra=(),**k):
    return [T('flat',shape,glass,opacity=op),*extra,
     C(shape+inner,a,b,a=70,fill_rule='evenodd',**{'lit':.5,'sun':-60,'glint':glint,'dark':.6,'ink':.8,**k})]
glare=[T('flat','M20 27Q22 20 29 18L31 21Q25 23 23 29Z','#ffffff',opacity=.75)]
L['round']=frame(ring(32,32,22),ring(32,32,17.500),'#ffdc70','#c06c18','#fffce0','#d8f4ff','#a0d0ff',.22,glare)
L['monocle']=frame(ring(32,32,22),ring(32,32,16.500),'#ffe890','#b85c18','#fffce0','#d8fff0','#a0e8d0',.24,[*glare])+[C(ring(32,54,3.500),'#ffe890','#b85c18',ink=.6,lit=.3,dark=.3)]
L['hearts']=frame(heart(32,33,22),heart(32,33,16.500),'#ff6ca4','#a81858','#ffd8e8','#ff9cc8','#f05ca0',.42,[T('flat','M17 24Q19 18 25 19Q21 22 20 27Z','#ffffff',opacity=.8)])
L['stars']=frame(star(32,34,30,.62),star(32,34,22.500,.64),'#ffe070','#e08020','#fffce0','#ffd8f8','#a890ff',.36,[T('flat','M25 28Q27 25 31 24Q28 28 27 32Z','#ffffff',opacity=.8)])
SH='M8 22Q32 14 56 22Q58 48 38 50Q32 51 26 50Q6 48 8 22Z'
L['shades']=[C(SH,'#3c3460','#0c0818',a=70,ink=1,lit=.8,sun=-90,glint='#a898e0',dark=0,opacity=1),T('flat','M16 25L25 23.500L17 40Q13 34 16 25Z','#8cc8ff',opacity=.55),T('flat','M29 23.500L33 23L23 45L20 43Z','#8cc8ff',opacity=.4)]
L['goggles']=frame(ring(32,32,25),ring(32,32,16),'#d89048','#6c3018','#ffe0a0','#58ffd0','#1c98a8',.45,[T('flat','M21 28Q23 21 30 20L31 23Q26 24 24 30Z','#ffffff',opacity=.8)],lit=.8,dark=1)+[C(ring(32+20.500*math.cos(t),32+20.500*math.sin(t),2),'#ffe8a0','#b06020',ink=.35,lit=0,dark=0) for t in (.785,2.356,3.927,5.498)]
def save(n,g,unit):
    o=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="192" unit="{unit}">\n'+''.join(f'  <g id="{i}">\n'+'\n'.join(filter(None,r))+'\n  </g>\n' for i,r in g.items())+'</svg>\n'
    (Path(__file__).parent / 'painted' / f'{n}.svg').write_text(o)
save('wear',P,38);save('wear-lens',L,24)

// All plates are drawn from seeded curves, particles, pigment noise and height fields.
import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
function paint(piece){
 const canvas=document.createElement('canvas'), c=canvas.getContext('2d')
 const sky=piece===0, W=canvas.width=sky?2400:900,H=canvas.height=sky?680:600
 let seed=453298+piece*24
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const {sin,cos,pow,exp,abs,floor,sqrt,PI,min,max}=Math
 const table=Array.from({length:65536},rand)
 const mix=(a,b,t)=>a+(b-a)*t, smooth=x=>x*x*(3-2*x)
 function noise(x,y=0){
  let u=floor(x),v=floor(y),f=smooth(x-u),g=smooth(y-v)
  const k=u+v*313
  return mix(mix(table[k&65535],table[(k+1)&65535],f),mix(table[(k+313)&65535],table[(k+314)&65535],f),g)
 }
 function fbm(x,y){let r=0,a=.51;for(let i=0;i<8;i++,x=x*2.03+7,y=y*2.07+2,a*=.5)r+=a*noise(x,y);return r}
 function line(x,y,X,Y,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()}
 function poly(points,col){
  c.beginPath()
  for(const p of points)c.lineTo(...p)
  c.closePath();c.fillStyle=col;c.fill()
 }
 function grad(y,h,cols){
  let g=c.createLinearGradient(0,y,0,y+h);cols.forEach((a,i)=>g.addColorStop(i/(cols.length-1),a));return g
 }
 function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');dot(x,y,r,g)}
 function stars(n){
  c.globalCompositeOperation='lighter'
  for(let i=0;i<n;i++){
    let x=rand()*W,y=rand()*H,r=.35+pow(rand(),6)*1.9
    c.globalAlpha=.18+rand()*.7
    if(r>1.65)glow(x,y,r*5,rand()>.5?'#92caff8c':'#d8b4ff77')
    dot(x,y,r,rand()>.5?'#ddf2ff':'#fbefe8')
    if(r>2.1&&rand()>.55){
      line(x-7,y,x+7,y,'#cff6ffab',.7);line(x,y-9,x,y+9,'#ebfafca1',.7)
    }
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
 }
 function pine(x,y,h,col){
  rect(x-h*.012,y-h,h*.024,h*1.1,col)
  for(let j=0;j<24;j++){
   let t=j/24,l=(.045+.13*t)*h,b=y-h+t*h
   for(let s of [-1,1])poly([[x,b-h*.08],[x+s*l*(.5+rand()*.6),b+h*(.05+.05*rand())],[x,b+h*.03]],col)
  }
 }
 function ridge(f,col,t=0){
  let pts=[[0,H]]
  for(let x=0;x<=W;x++) pts.push([x,f(x)+rand()*1.6])
  pts.push([W,H]);poly(pts,col)
  if(t)for(let x=0;x<W;x+=max(t*.05,1)*(.5+rand()))pine(x,f(x)+t*.08,t*(.18+.84*rand())*(.4+noise(x/80)),col)
 }
 function birds(x,y,n,col){
  for(let i=0;i<n;i++){
    let a=x+rand()*180,b=y+rand()*60,r=4+rand()*11
    c.beginPath();c.moveTo(a-r,b-r*.36);c.quadraticCurveTo(a-r*.34,b-r*.35,a,b);c.quadraticCurveTo(a+r*.28,b-r*.5,a+r,b-r*.62)
    c.quadraticCurveTo(a+r*.35,b-r*.45,a,b+r*.19);c.fillStyle=col;c.fill()
  }
 }
 function mist(color,y,scale,n){
   for(let i=0;i<n;i++){
    let x=rand()*W,b=y+(rand()-.5)*scale+22*sin(x*.012)
    c.globalAlpha=.04+.14*rand()
    rect(x,b,14+rand()*160,1+rand()*3,color)
   }
   c.globalAlpha=1
 }
 function peaks(points,col,light,rough=40){
   let f=x=>{
    for(let i=1;i<points.length;i++) if(x<=points[i][0]){
      let [a,b]=points[i-1],[X,Y]=points[i]
      return mix(b,Y,(x-a)/(X-a))+rough*(fbm(x/38,137)-.5)
    }
    return H
   }
   ridge(f,col)
   for(let x=1;x<W;x++){
     const y=f(x),q=f(x+3)-f(x-2)
     let length=(.4+fbm(x*.08,21))*(12+abs(q)*5)*(1+rand())
     if(q<0)for(let i=0;i<length;i++){
       if(rand()<(1-i/length)*1.35)rect(x-i*.48+noise(x/18,i/22)*6-3,y+i,2,2,light)
     }
   }
 }
 if(sky){
   const map=c.createImageData(W,H)
   for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
    const u=x/W,v=y/H
    let n=fbm(5*u+5,3*v+80),b=fbm(8*u-n,4*v+n)
    let d=v-.95+u*.69-.27*(b-.5)-.15*sin(u*10)
    let haze=exp(-d*d*14)*pow(n+b,3)*.6
    let aur= v-.78+.28*sin(5*u+.1)+.1*sin(13*u+2)+.04*(n-.5)
    let light=(.2+noise(u*170)*.25+fbm(u*7,34))*(.55*exp(-abs(aur)*6)+.14*exp(-abs(aur)*32))
    let a=exp(-((u-.19)**2)*14)*(light*.63+haze*.5+v*v*.6)
    let p=exp(-((u-.69)**2)*14)*(haze*.87+v*v*1.12+light*.28)
    const fine=rand()*5-2.5
    const dust=pow(fbm(x*.014+4,y*.022+6),2)
    map.data[i]=7+6*v+fine+(38+50*dust)*p+2*a
    map.data[i+1]=12+9*v+fine+(60+26*dust)*a+19*p
    map.data[i+2]=29+13*v+fine+(66+48*dust)*a+(66+45*dust)*p
    map.data[i+3]=255
   }
   c.putImageData(map,0,0)
   stars(3100)
   for(let i=0;i<3;i++){
    let x=[511,1270,2110][i],y=[186,94,300][i]
    let g=c.createLinearGradient(x,y,x+130,y-53)
    g.addColorStop(0,'#cceeffb0');g.addColorStop(1,'transparent')
    line(x,y,x+130,y-53,g,1.5);glow(x,y,6,'#a5dbff9b')
   }
   for(let j=0;j<3;j++){
    let points=[]
    for(let x=0;x<W+120;x+=85){
     let v=abs(x/W-.52)*2
     points.push([x,559+j*52+rand()*83-v**2*149])
    }
    peaks(points,['#292653','#111938','#090f22'][j],['#4a4070','#2d3150','#161d35'][j],54)
   }
   ridge(x=>670-164*(abs(x/W-.5)*2)**3+52*fbm(x/130,50),'#060c18',36)
   rect(0,0,W,180,grad(0,180,['#070d1caa','transparent']))
   rect(0,520,W,160,grad(520,160,['transparent','#070e1ae6']))
 }
 if(piece===1){
   rect(0,0,W,H,grad(0,385,['#bc2946','#f95a42','#ff9959','#ffd580']))
   glow(504,228,290,'#ffcb5c'); dot(502,217,121,'#fff4b5')
   mist('#ffc88c',169,155,170);mist('#fff8aa',275,65,90)
   birds(223,135,6,'#611f39')
   for(let j=0;j<5;j++){
     let f=x=>225+j*34+(70-j*6)*sin(x/(93+j*39)+j*2.5)+110*fbm(x/118,12+j*3)-abs(x-450)*.16
     ridge(f,['#f57752','#de4952','#b52e46','#822041','#4a1839'][j])
   }
   rect(0,399,W,201,grad(399,200,['#ffb36a','#f95b46','#a42a47']))
   for(let i=0;i<2400;i++){
     let x=W*rand(),y=399+rand()*201
     rect(x,y,1+rand()*49,.5+rand()*2,abs(x-468)<rand()*(y-300)*.57?'#fff3a596':'#941e4736')
   }
   for(let j=0;j<3;j++){
     ridge(x=>500+j*77+noise(x/170,4+j)*28-abs(x-437)*(.45+j*.028)+58*sin(x*.011+j*2.8)+45*fbm(x/100,2*j),
     ['#57163b','#301738','#15152c'][j],9+j*14)
   }
   for(let i=0;i<36;i++){
     let x=rand()*270
     pine(x,570-(260-x)*.26,30+rand()*(340-x)*.55,'#14142a')
   }
 }
 if(piece===2){
   rect(0,0,W,H,grad(0,370,['#4598b4','#aedbd9','#f9e7c0']))
   for(let i=0;i<350;i++){
     let x=rand()*1040,y=180+rand()*93+30*cos(x*.016)
     dot(x,y,rand()*40,'#ffefd245')
   }
   mist('#fffae6',230,75,85);birds(643,125,6,'#1a4552')
   peaks([[0,345],[400,310],[540,324],[645,253],[755,338],[900,294]],'#51959d','#fcf2d6')
   rect(0,340,W,260,'#126981')
   function breaker(ox,oy,sc,flip){
     c.save();c.translate(ox,oy);c.scale(sc*flip,sc)
     const colors=['#063154','#045073','#096080','#067590','#148a9c','#37aeb0','#89d6c9','#dff0da']
     // Curving bands bend into a falling lip of spray.
     const pt=(t,s)=>{
       let a=pow(t,1.2),z=1-s
       let x=mix(-380+1430*t,650-300*cos(t*4.85)-220*t,z**.72)
       let y=mix(570-32*sin(9*t),310-233*sin(t*4.85)-12*t+75*cos(t*4),z)
       return [x-440*pow(1-t,5)*z,y+20*sin(t*10+s*5)*s]
     }
     for(let i=0;i<520;i++){
       let s=1-i/520
       let col=colors[min(6,floor((1-s)**4*5+rand()*2))]
       c.beginPath()
       for(let k=0;k<=260;k++){
         let t=k/260,[x,y]=pt(t,s)
         c.lineTo(x,y+11*(fbm(x/40,s*16)-.5)+2*rand())
       }
       c.lineWidth=6;c.strokeStyle=col;c.stroke()
     }
     for(let i=0;i<1300;i++){
       const s=rand(),t=rand(),d=rand()*.14
       c.beginPath()
       for(let k=0;k<25;k++){
         const [x,y]=pt(t+k*d/25,s)
         c.lineTo(x-4+8*noise(x/40,y/40),y+18*(fbm(x/53,s*15)-.5))
       }
       c.strokeStyle=rand()>.5?'#befff764':'#071f4a6b';c.lineWidth=rand()*2.4;c.stroke()
     }
     for(let i=0;i<6500;i++){
       let t=rand()*.62,s=rand()**4*.22,[x,y]=pt(t,s)
       let b=noise(t*44,s*6)*73+noise(t*125)*15
       let l=rand()**1.7*b
       x+=l*(.6+t);y-=l+sin(t*23)*8
       dot(x,y,1+rand()**2*12,rand()>.26?'#f5f1d6c9':'#a5d9d2a6')
       if(i%4===0)dot(x+rand()*83,y-rand()*69,rand()*3.4,'#fff8ddb5')
     }
     c.restore()
   }
   breaker(0,10,1,1);breaker(1110,328,.59,-1);breaker(-130,412,.54,1)
 }
 if(piece===3||piece===6){
  const purple=piece===3
  rect(0,0,W,H,grad(0,390,purple?['#282356','#5c4399','#bc72b4','#ffac97']:['#0b4a8a','#359cd2','#ffd095']))
  stars(690)
  const x=purple?590:315
  glow(x,149,170,'#ffd7b99f');dot(x,149,67,'#fff7d9')
  mist('#ffc5d4',249,65,120)
  for(let j=0;j<3;j++){
    const col=purple?['#915494','#553676','#291e55']:['#2366a4','#104784','#0c285b']
    peaks([[0,204+j*29],[120,251+j*41],[210+j*54,143+j*64],[285+j*54,210+j*64],[375+j*45,228+j*66],[555,313+j*33],[690+j*38,238+j*43],[782+j*31,198+j*43],[900,151+j*59]],col[j],purple?['#ffb4b2','#bd78ae','#755290'][j]:'#88b3db',78)
  }
  rect(0,386,W,214,grad(386,214,purple?['#f598af','#96549d','#422e6b']:['#95d3ed','#317fcb','#123068']))
  for(let i=0;i<2900;i++){
    let a=rand()*W,b=386+rand()*214
    rect(a,b,3+rand()*72,rand()*3,abs(a-x+20)<rand()*(b-283)*.35?'#ffe4cba8':'#28195133')
  }
  ridge(x=>493-182*(abs(x-470)/470)**2+33*fbm(x/115,77),'#191839',40)
  ridge(x=>603-205*(abs(x-317)/550)**2+49*fbm(x/105,17),'#0d112e',72)
  if(purple) for(let i=0;i<22;i++)pine(rand()*156,445+rand()*136,130+rand()*189,'#100f2c')
  else {
    poly([[474,372],[474,470],[431,470]],'#fff1c5')
    poly([[479,398],[479,470],[512,470]],'#e6af77')
    poly([[418,477],[519,477],[502,488],[438,488]],'#142447')
  }
 }
 if(piece===4||piece===5){
  const fall=piece===5
  rect(0,0,W,H,grad(0,490,fall?['#ca4631','#fca34a','#fff696']:['#598c92','#d6dbbb','#fcdd9b']))
  dot(397,203,86,'#fff5c6');birds(555,132,5,'#623c31')
  for(let j=0;j<6;j++){
    const y=141+j*63
    let col=fall?['#e49a58','#c0653c','#a4412f','#792733','#451f32','#301732']:['#81a09a','#698985','#416e6e','#275258','#12333e','#09222f']
    ridge(x=>y+63*sin(j*3+x*.006)+88*fbm(x/167,j*51),grad(y-40,178,[col[j],col[j],col[j]+'88']),fall?0:6+j*10)
  }
  if(fall)for(let i=0;i<3800;i++){
    let x=rand()*W,y=399+rand()*238+56*sin(x*.006),r=rand()*max(2,(y-316)/37)
    line(x,y,x+3,y+r*5,'#41202d',1.2)
    dot(x,y,r,rand()>.4?'#ff5328':'#ffb035')
    dot(x+r*.5,y+r*.3,r*.43,'#991829')
  }
  else for(let i=0;i<29;i++)pine(rand()*W,500+rand()*180,rand()*238,'#0a2430')
 }
 if(!sky){
  let map=c.getImageData(0,0,W,H)
  for(let i=0;i<map.data.length;i+=4){
   const x=(i/4)%W,y=floor(i/4/W)
   const f=(rand()+rand()-1)*27+10*(noise(x/4,y/5)-.5)-13*((x/W-.5)**2+(y/H-.5)**2)
   for(let k=0;k<3;k++)map.data[i+k]+=f
  }
  c.putImageData(map,0,0)
 }
 return canvas.toDataURL('image/jpeg',.925).split(',')[1]
}
const browser=await chromium.launch({args:['--no-sandbox']})
const page=await browser.newPage({viewport:{width:1200,height:870}})
await page.setContent('<body style="margin:0;background:#080d17;font-size:0">')
for(let i=0;i<7;i++){
 const url=await page.evaluate(paint,i)
 writeFileSync('public/'+i+'.jpg',Buffer.from(url,'base64'))
 await page.evaluate(({url,i})=>{const img=new Image();img.width=i?400:1200;img.src='data:image/jpeg;base64,'+url;document.body.append(img);return img.decode()},{url,i})
}
await page.screenshot({path:'plates.png'})
await browser.close()

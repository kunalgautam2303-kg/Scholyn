(function(){
"use strict";
/* Scholyn home journey. Scroll-scrubbed canvas story, hero word scramble, count-up and reveal effects. */
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
var $=function(i){return document.getElementById(i)};
var cl=function(v){return Math.max(0,Math.min(1,v))},seg=function(p,a,b){return cl((p-a)/(b-a))},E=function(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2},lerp=function(a,b,t){return a+(b-a)*t};
var IV="#FAF6EC",INK="#12131C",INK2="#1E2030",GOLD="#E2B14E",GOLD2="#C99A3B",SAND="#F2EBDA";
var cv=$("cv");
if(!cv||!cv.getContext)return;
var ctx=cv.getContext("2d"),W=0,H=0,dpr=1;
var main=cv.closest(".hm");
if(!ctx||!main||reduce||typeof IntersectionObserver!=="function")return;
if(main.classList.contains("hm-animated"))return;
main.classList.add("hm-animated");
var hdr=document.querySelector(".scholyn-public-header"),topH=76;
function setTop(){topH=hdr?hdr.offsetHeight:76;document.documentElement.style.setProperty("--hm-top",topH+"px")}
setTop();
/* the header can change height after load (web fonts, logout button): re-measure so the pinned scene never sits below it */
if(window.ResizeObserver&&hdr)new ResizeObserver(function(){setTop();kick()}).observe(hdr);
function size(){dpr=Math.min(3,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr}
size();addEventListener("resize",function(){setTop();size();kick()});
var jEl=$("journey"),target=0,P=0,T=0,last=performance.now(),visible=true,raf=0;
function onScroll(){var r=jEl.getBoundingClientRect(),vh=innerHeight-topH;target=cl((topH-r.top)/Math.max(1,r.height-vh));visible=r.bottom>0&&r.top<innerHeight;kick()}
addEventListener("scroll",onScroll,{passive:true});
var puffs=[];for(var i=0;i<16;i++){var a=Math.random()*6.28,d=Math.pow(Math.random(),.6);puffs.push([Math.cos(a)*d,Math.sin(a)*d*.7,.18+Math.random()*.22])}
function rr(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)}
function circ(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,6.2832)}
function cloud(x,y,s,al){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalAlpha=al;ctx.fillStyle="#FFFDF8";ctx.beginPath();ctx.moveTo(-50,20);ctx.bezierCurveTo(-40,2,-22,1,-12,3);ctx.bezierCurveTo(-3,-38,48,-43,65,-5);ctx.bezierCurveTo(85,-14,105,0,108,12);ctx.quadraticCurveTo(125,12,135,20);ctx.closePath();ctx.fill();ctx.restore()}
function landscape(gy,p){
 var sun=ctx.createLinearGradient(0,gy*.12,0,gy*.5);sun.addColorStop(0,"#EBC36D");sun.addColorStop(1,"#FAF6EC");ctx.fillStyle=sun;circ(W*.88,gy*.24,Math.min(70,W*.055));ctx.fill();
 ["#F4E7D0","#EDDBB9","#E8D2A7"].forEach(function(color,i){var y=gy-(3-i)*H*.055;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(0,y);for(var x=0;x<=W+100;x+=100){var yy=y-Math.sin(x/W*7+i-p*(i+1))*H*.045;ctx.lineTo(x,yy)}ctx.lineTo(W,gy);ctx.closePath();ctx.fill()});
 var k=Math.min(1,W/1100),x=W*.88,y=gy-8;ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.fillStyle="#D9BF8E";ctx.fillRect(-65,-65,130,65);ctx.fillStyle="#E8D5AF";ctx.beginPath();ctx.moveTo(-76,-65);ctx.lineTo(0,-106);ctx.lineTo(76,-65);ctx.closePath();ctx.fill();ctx.fillStyle="#FAF6EC";for(var i=-2;i<=2;i++)ctx.fillRect(i*24-5,-61,10,57);ctx.fillStyle="#C4A46B";ctx.fillRect(-76,-4,152,4);ctx.fillRect(-2,-134,2,29);ctx.fillStyle="#D4A13D";ctx.fillRect(0,-134,24,13);ctx.restore();
}
function busSide(x,gy,s,spin){
 ctx.save();ctx.translate(x,gy);ctx.scale(s,s);
 ctx.fillStyle="rgba(17,20,45,.13)";ctx.beginPath();ctx.ellipse(145,2,151,7,0,0,Math.PI*2);ctx.fill();
 var g=ctx.createLinearGradient(0,-125,0,-15);g.addColorStop(0,"#FFE09A");g.addColorStop(.25,"#EFB94D");g.addColorStop(.7,"#DCA136");g.addColorStop(1,"#B77D20");ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(8,-28);ctx.lineTo(8,-108);ctx.quadraticCurveTo(8,-126,27,-126);ctx.lineTo(222,-126);ctx.quadraticCurveTo(242,-126,248,-106);ctx.lineTo(255,-77);ctx.lineTo(281,-69);ctx.quadraticCurveTo(292,-65,292,-49);ctx.lineTo(292,-25);ctx.closePath();ctx.fill();
 ctx.fillStyle="#11142D";rr(17,-113,222,43,5);ctx.fill();var glass=ctx.createLinearGradient(0,-112,0,-72);glass.addColorStop(0,"#697181");glass.addColorStop(1,"#22283B");ctx.fillStyle=glass;for(var i=0;i<6;i++){rr(21+i*31,-109,27,35,2);ctx.fill()}rr(211,-109,23,35,3);ctx.fill();
 ctx.strokeStyle="#70501C";ctx.lineWidth=1;ctx.strokeRect(202,-114,37,85);ctx.fillStyle="#232638";ctx.fillRect(8,-65,194,3);ctx.fillRect(8,-31,284,5);ctx.fillStyle="#F9D88A";ctx.fillRect(14,-59,182,2);ctx.fillRect(14,-36,182,2);ctx.fillStyle="#11142D";ctx.font="600 19px Georgia,serif";ctx.fillText("Scholyn",91,-42);ctx.fillStyle="#FFF4CC";rr(280,-53,10,10,2);ctx.fill();ctx.fillStyle="#A34C35";ctx.fillRect(8,-56,4,12);ctx.fillStyle="#222638";rr(3,-29,22,8,2);ctx.fill();rr(276,-29,21,8,2);ctx.fill();
 [59,252].forEach(function(wx){ctx.fillStyle="#171923";circ(wx,-19,19);ctx.fill();ctx.fillStyle="#A6A4A1";circ(wx,-19,11);ctx.fill();ctx.strokeStyle="#494B55";ctx.lineWidth=2;for(var k=0;k<6;k++){var an=spin+k*Math.PI/3;ctx.beginPath();ctx.moveTo(wx+Math.cos(an)*4,-19+Math.sin(an)*4);ctx.lineTo(wx+Math.cos(an)*9,-19+Math.sin(an)*9);ctx.stroke()}ctx.fillStyle="#E5E0D6";circ(wx,-19,3);ctx.fill()});ctx.restore()
}
function busTop(cx,cy,ang,s){
 ctx.save();ctx.translate(cx,cy);ctx.rotate(ang);
 var g=ctx.createLinearGradient(80*s,0,300*s,0);g.addColorStop(0,"rgba(255,226,150,.5)");g.addColorStop(1,"rgba(255,226,150,0)");ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(78*s,-22*s);ctx.lineTo(300*s,-74*s);ctx.lineTo(300*s,74*s);ctx.lineTo(78*s,22*s);ctx.fill();
 ctx.fillStyle="rgba(0,0,0,.35)";rr(-78*s,-26*s,160*s,64*s,14*s);ctx.fill();
 ctx.fillStyle="#F2C463";rr(-80*s,-32*s,160*s,64*s,14*s);ctx.fill();
 ctx.fillStyle="#D9A63F";rr(-66*s,-22*s,112*s,44*s,8*s);ctx.fill();
 ctx.fillStyle=INK;rr(56*s,-26*s,16*s,52*s,5*s);ctx.fill();
 ctx.fillStyle="rgba(18,19,28,.3)";rr(-50*s,-12*s,22*s,24*s,3*s);ctx.fill();rr(-6*s,-12*s,22*s,24*s,3*s);ctx.fill();
 ctx.fillStyle="#FFF8DA";ctx.fillRect(78*s,-26*s,3*s,9*s);ctx.fillRect(78*s,17*s,3*s,9*s);ctx.restore()
}
function planeShape(s){ctx.beginPath();ctx.moveTo(0,-95*s);ctx.quadraticCurveTo(12*s,-80*s,12*s,-40*s);ctx.lineTo(110*s,10*s);ctx.lineTo(110*s,24*s);ctx.lineTo(12*s,6*s);ctx.lineTo(10*s,60*s);ctx.lineTo(38*s,80*s);ctx.lineTo(38*s,90*s);ctx.lineTo(0,82*s);ctx.lineTo(-38*s,90*s);ctx.lineTo(-38*s,80*s);ctx.lineTo(-10*s,60*s);ctx.lineTo(-12*s,6*s);ctx.lineTo(-110*s,24*s);ctx.lineTo(-110*s,10*s);ctx.lineTo(-12*s,-40*s);ctx.quadraticCurveTo(-12*s,-80*s,0,-95*s);ctx.closePath()}
function plane(cx,cy,s,sh){
 ctx.save();ctx.translate(cx+sh,cy+sh*1.2);ctx.fillStyle="rgba(18,19,28,.28)";ctx.scale(.9,.9);planeShape(s);ctx.fill();ctx.restore();
 ctx.save();ctx.translate(cx,cy);ctx.fillStyle="#FFFDF7";planeShape(s);ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=2*s;ctx.stroke();
 ctx.fillStyle=GOLD;ctx.beginPath();ctx.ellipse(0,-70*s,6*s,10*s,0,0,6.283);ctx.fill();
 ctx.fillStyle=INK;[-46,46].forEach(function(x){rr(x*s-6*s,-8*s,12*s,24*s,5*s);ctx.fill()});ctx.restore()
}
function grad(x,gy,s,cap){
 ctx.save();ctx.fillStyle="rgba(18,19,28,.25)";ctx.beginPath();ctx.ellipse(x,gy+2,46*s,6*s,0,0,6.283);ctx.fill();ctx.restore();
 ctx.fillStyle=INK;ctx.beginPath();ctx.moveTo(x-28*s,gy-128*s);ctx.lineTo(x+28*s,gy-128*s);ctx.lineTo(x+44*s,gy);ctx.lineTo(x-44*s,gy);ctx.closePath();ctx.fill();
 ctx.fillStyle=GOLD;[-1,1].forEach(function(sd){ctx.beginPath();ctx.moveTo(x+sd*16*s,gy-128*s);ctx.lineTo(x+sd*8*s,gy-128*s);ctx.lineTo(x+sd*14*s,gy-60*s);ctx.lineTo(x+sd*22*s,gy-60*s);ctx.fill()});
 var up=cl(cap*4);ctx.strokeStyle=INK;ctx.lineWidth=11*s;ctx.lineCap="round";
 [-1,1].forEach(function(sd){var ex=x+sd*lerp(34,46,up)*s;ctx.beginPath();ctx.moveTo(x+sd*24*s,gy-120*s);ctx.lineTo(ex,gy-lerp(70,168,up)*s);ctx.stroke();ctx.fillStyle="#B07A52";circ(ex,gy-lerp(66,174,up)*s,7*s);ctx.fill()});
 ctx.fillStyle="#B07A52";circ(x,gy-146*s,19*s);ctx.fill();ctx.fillStyle=INK;ctx.beginPath();ctx.arc(x,gy-152*s,19*s,3.3,6.1);ctx.fill();
 var cy=gy-168*s-Math.sin(cl(cap)*Math.PI)*260*s;
 ctx.save();ctx.translate(x+cap*30*s,cy);ctx.rotate(cap*9);ctx.fillStyle=INK;ctx.beginPath();ctx.moveTo(-30*s,0);ctx.lineTo(0,-12*s);ctx.lineTo(30*s,0);ctx.lineTo(0,12*s);ctx.closePath();ctx.fill();ctx.strokeStyle=GOLD;ctx.lineWidth=2*s;ctx.stroke();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(22*s,16*s);ctx.stroke();ctx.restore()
}
function ground(gy,txt,shift,fill){
 ctx.fillStyle=fill;ctx.fillRect(0,gy,W,H-gy);
 ctx.save();ctx.beginPath();ctx.rect(0,gy,W,H-gy);ctx.clip();ctx.font="500 "+Math.round((H-gy)*.9)+"px Fraunces,serif";ctx.strokeStyle="rgba(138,95,18,.22)";ctx.lineWidth=1.5;ctx.strokeText(txt,40-shift,gy+(H-gy)*.86);ctx.restore();
 ctx.fillStyle="rgba(18,19,28,.28)";for(var i=0;i<40;i++){var x=((i*90-shift*2)%(W+90)+W+90)%(W+90)-45;ctx.fillRect(x,gy+10,40,2)}
}
function frame(now){
 now=now||performance.now();var dt=Math.min(.05,(now-last)/1000);last=now;if(!reduce)T+=dt;
 P+=(target-P)*(reduce?1:.14);if(Math.abs(target-P)<.0004)P=target;var p=P;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;
 var gy=Math.round(H*.82),s0=Math.min(1,W/1440);
 var aOut=seg(p,.1,.17);
 if(aOut<1){
  var sk=ctx.createLinearGradient(0,0,0,gy);sk.addColorStop(0,"#FAF6EE");sk.addColorStop(.6,"#FAF6EE");sk.addColorStop(1,IV);ctx.fillStyle=sk;ctx.fillRect(0,0,W,H);
  var sun=ctx.createRadialGradient(W*.82,gy*.7,0,W*.82,gy*.7,W*.28);sun.addColorStop(0,"rgba(232,176,72,.13)");sun.addColorStop(1,"rgba(232,176,72,0)");ctx.fillStyle=sun;ctx.fillRect(0,0,W,H);
  ctx.save();
  cloud(((T*14)%(W+300))-150,gy*.22,1.1,.9);cloud(((T*8+W*.5)%(W+300))-150,gy*.4,.8,.7);
  var gA=Math.round(H*.86),drive=E(seg(p,.02,.12)),bs=Math.min(1.35,W/1000,H/450)*lerp(.95,1.05,drive),bw=290*bs,roll=reduce?1:E(cl(T/2.2));
  var bx=lerp(lerp(-bw-40,W*.04,roll),W/2-bw/2,drive)+(reduce?0:Math.sin(T*9)*.6);
  var z=1+E(aOut)*.12,zx=W/2,zy=gA-60*bs;ctx.translate(zx,zy);ctx.scale(z,z);ctx.translate(-zx,-zy);
  landscape(gA,p);ctx.fillStyle="#393943";ctx.fillRect(0,gA,W,Math.max(16,H*.035));ctx.fillStyle="#FAF6EE";for(var lane=-1;lane<W/90+2;lane++){ctx.fillRect(lane*90-(p*1800%90),gA+8,40,2)}
  busSide(bx,gA,bs,(roll<1?T*8:0)+p*120);
  ctx.restore();
  if(aOut>0){ctx.globalAlpha=E(aOut);ctx.fillStyle=IV;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
 }
 var bIn=seg(p,.16,.2),cOut=seg(p,.6,.66);
 if(bIn>0&&cOut<1){
  var R=Math.min(200,W*.14),RW=Math.min(180,W*.38),ry=H*.4,busY=H*.45,s=s0;
  var pan=E(seg(p,.29,.34))*(ry+RW/2+30);
  ctx.save();ctx.globalAlpha=bIn;ctx.fillStyle=IV;ctx.fillRect(0,0,W,H);
  ctx.strokeStyle="rgba(138,95,18,.08)";ctx.lineWidth=1;for(var gx=0;gx<W;gx+=64){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,H);ctx.stroke()}for(var gyy=(-pan%64);gyy<H;gyy+=64){ctx.beginPath();ctx.moveTo(0,gyy);ctx.lineTo(W,gyy);ctx.stroke()}
  var open=E(cOut);ctx.translate(0,-pan);
  ctx.strokeStyle=INK;ctx.lineWidth=RW+open*W;ctx.lineCap="butt";
  ctx.beginPath();ctx.moveTo(-50,ry);ctx.lineTo(W/2-R,ry);ctx.arc(W/2-R,ry+R,R,-Math.PI/2,0);ctx.lineTo(W/2,H*8);ctx.stroke();
  ctx.lineWidth=Math.max(0,RW-24);ctx.strokeStyle="#23253A";ctx.stroke();
  var dist=seg(p,.33,.6)*H*3.2;
  ctx.setLineDash([26,22]);ctx.lineDashOffset=-dist-p*900;ctx.strokeStyle="rgba(226,177,78,.85)";ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([]);
  ctx.restore();
  var cols=["#3B3FA8","#0F7B63","#B8325A","#2D6FB5"];
  if(p>.3&&open<1)for(var i=0;i<4;i++){var y=busY+H*.55+i*H*.75-dist;if(y<-40||y>H+40)continue;var lit=y<busY;ctx.globalAlpha=1-open;ctx.strokeStyle=cols[i];ctx.lineWidth=4;ctx.shadowColor=cols[i];ctx.shadowBlur=lit?20:0;ctx.beginPath();ctx.moveTo(W/2-RW/2+10,y);ctx.lineTo(W/2+RW/2-10,y);ctx.stroke();[W/2-RW/2+10,W/2+RW/2-10].forEach(function(x){ctx.fillStyle=lit?cols[i]:IV;circ(x,y,8);ctx.fill();ctx.stroke()});ctx.shadowBlur=0;ctx.globalAlpha=1}
  var q=seg(p,.18,.31),L1=W/2-R+200,L2=Math.PI*R/2,L3=Math.max(60,H*.5),Lt=L1+L2+L3,d=E(q)*Lt,bx2,by,ang;
  if(d<L1){bx2=-200+d;by=ry;ang=0}else if(d<L1+L2){var aa=(d-L1)/R;bx2=W/2-R+Math.sin(aa)*R;by=ry+R-Math.cos(aa)*R;ang=aa}else{bx2=W/2;by=ry+R+(d-L1-L2);ang=Math.PI/2}
  by-=pan;if(p>.29)by=Math.max(by,busY);
  var morph=seg(p,.62,.65);ctx.globalAlpha=bIn*(1-morph);busTop(bx2,by,ang,s*1.05);ctx.globalAlpha=1
 }
 var dIn=seg(p,.6,.66);
 if(dIn>0&&p<.86){
  var busY2=H*.45;ctx.save();ctx.globalAlpha=dIn;
  var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#F6D79B");g.addColorStop(1,"#E8A860");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  var rw=Math.min(300,W*.58),run=seg(p,.64,.76)*H*3+p*400;
  ctx.fillStyle=INK;ctx.fillRect(W/2-rw/2,0,rw,H);
  ctx.strokeStyle="rgba(250,246,236,.85)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(W/2-rw/2+12,0);ctx.lineTo(W/2-rw/2+12,H);ctx.moveTo(W/2+rw/2-12,0);ctx.lineTo(W/2+rw/2-12,H);ctx.stroke();
  ctx.setLineDash([50,40]);ctx.lineDashOffset=-run;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();ctx.setLineDash([]);
  for(i=-1;i<14;i++){var y2=((i*70+run)%(H+70)+H+70)%(H+70)-35;[W/2-rw/2-16,W/2+rw/2+16].forEach(function(x){ctx.fillStyle="#fff";ctx.shadowColor="#fff";ctx.shadowBlur=10;circ(x,y2,3.5);ctx.fill()})}ctx.shadowBlur=0;
  ctx.restore();
  var m2=seg(p,.62,.65),lift=E(seg(p,.66,.78));
  if(m2>0){ctx.globalAlpha=m2;plane(W/2,busY2-lift*H*.28,s0*(1+lift*.9),8+lift*90);ctx.globalAlpha=1}
 }
 var eIn=seg(p,.8,.84);
 if(eIn>0){
  var gySave=gy;gy=Math.round(H*.89);
  ctx.save();ctx.globalAlpha=eIn;var g2=ctx.createLinearGradient(0,0,0,gy);g2.addColorStop(0,"#F8DFB0");g2.addColorStop(.6,"#FBEBCB");g2.addColorStop(1,IV);ctx.fillStyle=g2;ctx.fillRect(0,0,W,H);
  var sn=ctx.createRadialGradient(W/2,gy,0,W/2,gy,W*.5);sn.addColorStop(0,"rgba(232,176,72,.7)");sn.addColorStop(1,"rgba(232,176,72,0)");ctx.fillStyle=sn;ctx.fillRect(0,0,W,gy);
  ctx.strokeStyle="rgba(18,19,28,.3)";ctx.lineWidth=1.5;
  var cx=W*.2;ctx.beginPath();ctx.moveTo(cx-120,gy);ctx.lineTo(cx-120,gy-20);ctx.lineTo(cx+120,gy-20);ctx.lineTo(cx+120,gy);for(i=0;i<5;i++){ctx.moveTo(cx-90+i*45,gy-20);ctx.lineTo(cx-90+i*45,gy-110)}ctx.moveTo(cx-120,gy-110);ctx.lineTo(cx+120,gy-110);ctx.lineTo(cx,gy-160);ctx.closePath();ctx.stroke();
  var tx=W*.78;[[0,230],[70,170],[-70,140]].forEach(function(o){ctx.strokeRect(tx+o[0]-28,gy-o[1],56,o[1]);for(var r=1;r<o[1]/26;r++){ctx.beginPath();ctx.moveTo(tx+o[0]-16,gy-o[1]+r*26);ctx.lineTo(tx+o[0]+16,gy-o[1]+r*26);ctx.stroke()}});
  cloud(((T*10)%(W+300))-150,gy*.25,1,.85);
  ground(gy,"YOUR FUTURE",Math.min(0,(p-.8)*3200-300),SAND);ctx.fillStyle=INK2;ctx.fillRect(0,gy,W,10);
  var arrive=E(seg(p,.82,.9));busSide(lerp(-320,W*.04,arrive),gy,s0*.72,p*200);
  grad(W/2,gy,s0*1.05,seg(p,.9,.99));ctx.restore();gy=gySave
 }
 var cIn=seg(p,.7,.79),cO2=seg(p,.81,.87),cov=Math.min(cIn,1-cO2);
 if(cov>0){var sc=lerp(.5,1.4,seg(p,.7,.87));for(i=0;i<puffs.length;i++){var pf=puffs[i],x=W/2+pf[0]*W*.6*sc,y=H/2+pf[1]*H*.8*sc,r=pf[2]*W*.5*sc;var rg=ctx.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,"rgba(255,255,255,"+.95*cov+")");rg.addColorStop(.6,"rgba(246,240,228,"+.6*cov+")");rg.addColorStop(1,"rgba(246,240,228,0)");ctx.fillStyle=rg;ctx.fillRect(x-r,y-r,r*2,r*2)}ctx.globalAlpha=Math.max(0,(cov-.6)/.4)*.97;ctx.fillStyle="#FFFBF1";ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
 overlays(p);
 if(visible&&(!reduce||Math.abs(target-P)>.0004))raf=requestAnimationFrame(frame);else raf=0
}
function kick(){if(!raf)raf=requestAnimationFrame(frame)}
var ov={hero:$("ovHero"),B:$("ovB"),CL:$("ovCL"),CR:$("ovCR"),D:$("ovD"),E:$("ovE"),cue:$("cue")};
function bump(p,a,b,f){f=f||.03;return Math.min(seg(p,a,a+f),1-seg(p,b-f,b))}
function show(el,o,tf){el.style.opacity=o;el.style.transform=tf||"";el.classList.toggle("on",o>.6);el.inert=o<=.6}
var MS=[["Class 9–10","Choose your stream with confidence","What Science, Commerce and Arts each lead to, explained simply.","Read the stream guide","#3B3FA8","careers/guides.html"],["Class 11–12","Plan your entrance exams early","JEE, NEET, CUET, CLAT and more, matched to the careers you like.","Explore exams","#0F7B63","/exams/"],["After Class 12","Pick the course that fits you","Eligibility, duration and where each course can take you.","Explore courses","#B8325A","/courses/"],["College","Shortlist colleges with confidence","Programmes, fees and admissions, checked at the source.","Explore colleges","#2D6FB5","/universities/"]];
var lastMi=-1,mob=function(){return innerWidth<=960};
function overlays(p){
 var hOut=seg(p,.03,.1);show(ov.hero,1-hOut,"translateY("+(-hOut*120)+"px)");
 ov.cue.style.opacity=1-seg(p,0,.04);
 show(ov.B,bump(p,.18,.31),"translateY("+((1-seg(p,.18,.22))*30)+"px)");
 var c=bump(p,.33,.6),mi=Math.min(3,Math.floor(seg(p,.33,.6)*4));
 show(ov.CL,c,mob()?"":"translateY(-50%)");show(ov.CR,c,"translateY(-50%)");
 if(mi!==lastMi){lastMi=mi;var m=MS[mi];$("mTag").textContent=m[0];$("mTag").style.background=m[4];$("mTitle").textContent=m[1];$("mText").textContent=m[2];$("mCta").firstChild.nodeValue=m[3]+" ";$("mCta").setAttribute("href",m[5]);var ds=$("mDots").children,rs=ov.CR.children;for(var i=0;i<4;i++){ds[i].className=i===mi?"a":"";rs[i].className="hm-row"+(i===mi?" a":"")}}
 show(ov.D,bump(p,.64,.74),mob()?"":"translateY(-50%)");
 show(ov.E,seg(p,.86,.92));
 var rl=$("rail").children,th=[0,.17,.33,.62,.84];for(var j=0;j<5;j++)rl[j].className=(p>=th[j]-.005&&(j===4||p<th[j+1]))?"a":""
}
var words=["course","career","college","exam","country"],wi=0,sw=$("sw"),chars="!<>-_/[]{}=+*^?#",mctx=document.createElement("canvas").getContext("2d");
function mw(w){mctx.font="italic 300 100px Fraunces,serif";return mctx.measureText(w).width/100+.04}
function paint(a){sw.replaceChildren(...a.map(function(x){var span=document.createElement("span");span.style.opacity=x.d?".4":"1";span.textContent=x.c;return span}))}
function fit(){sw.style.width=mw(words[wi])+"em"}
paint(words[0].split("").map(function(c){return{c:c,d:0}}));fit();
function scramble(){var from=words[wi];wi=(wi+1)%words.length;var to=words[wi];fit();var len=Math.max(from.length,to.length),q=[],f=0;for(var i=0;i<len;i++){var s=Math.floor(Math.random()*24);q.push({f:from[i]||"",t:to[i]||"",s:s,e:s+8+Math.floor(Math.random()*24),c:""})}
 (function step(){var done=0,out=[];q.forEach(function(it){if(f>=it.e){done++;if(it.t)out.push({c:it.t,d:0})}else if(f>=it.s){if(!it.c||Math.random()<.28)it.c=chars[Math.floor(Math.random()*chars.length)];out.push({c:it.c,d:1})}else if(it.f)out.push({c:it.f,d:0})});paint(out);if(done===len)setTimeout(scramble,2000);else{f++;requestAnimationFrame(step)}})()}
if(!reduce)setTimeout(scramble,2000);
main.classList.add("hm-motion");
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.12});
document.querySelectorAll(".hm-rv").forEach(function(el,i){el.style.transitionDelay=(i%3)*.08+"s";io.observe(el)});
var counted=false,so=new IntersectionObserver(function(es){if(es[0].isIntersecting&&!counted){counted=true;var t0=performance.now();var nums=[].slice.call(document.querySelectorAll("[data-n]"));(function tick(n){var t=cl((n-t0)/1600),e=1-Math.pow(1-t,3);nums.forEach(function(b){b.textContent=Math.round(b.dataset.n*e)+b.dataset.s});if(t<1)requestAnimationFrame(tick)})(t0)}},{threshold:.4});so.observe($("stats"));
if(reduce)document.querySelectorAll("[data-n]").forEach(function(b){b.textContent=b.dataset.n+b.dataset.s});
var tags=["Careers","Courses","Colleges","Exams","Study abroad","Assessment","Scholarships","Visas"],mq="";for(var k=0;k<2;k++)tags.forEach(function(t){mq+="<span>"+t+"</span><span>✦</span>"});$("mq").innerHTML=mq;
document.querySelectorAll(".hm-q").forEach(function(c){c.addEventListener("pointermove",function(e){var r=c.getBoundingClientRect();c.style.setProperty("--x",e.clientX-r.left+"px");c.style.setProperty("--y",e.clientY-r.top+"px")})});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){fit();kick()});
new IntersectionObserver(function(es){visible=es[0].isIntersecting;if(visible)kick()}).observe(jEl);
onScroll();kick();
})();

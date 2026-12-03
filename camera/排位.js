'use strict';
const $=id=>document.getElementById(id),plan=$('plan'),pc=plan.getContext('2d'),D=1000,H=710,fmt=n=>n.toFixed(1),rad=Math.PI/180;
const C={a:'#edb16e',b:'#91dbcd',c:'#94bde8',t:'#b2cfea',head:'#b2bbbb',mark:'#f6a4a4'};
const jointGroups={
 torso:['躯干与头部',[['lean','躯干前倾',-40,85],['tilt','躯干侧倾',-45,45],['twist','躯干转向',-85,85],['nod','低头',-55,70],['look','头部转向',-85,85]]],
 armL:['左臂',armFields('L')],armR:['右臂',armFields('R')],
 legL:['左腿',legFields('L')],legR:['右腿',legFields('R')]
};
function armFields(side){return [['arm'+side,'肩部前举',-60,160],['spread'+side,'手臂外展',-15,130],['swing'+side,'肩部内旋',-80,80],['elbow'+side,'屈肘',0,145]]}
function legFields(side){return [['hip'+side,'大腿前抬',-55,115],['wide'+side,'大腿外展',-15,65],['knee'+side,'屈膝',0,150]]}
const jointFields=Object.values(jointGroups).flatMap(group=>group[1]);
function baseJoints(pose){const values=Object.fromEntries(jointFields.map(([key])=>[key,0]));if(pose==='kneel')Object.assign(values,{hipL:24,hipR:24,kneeL:116,kneeR:116});if(pose==='sit')Object.assign(values,{hipL:86,hipR:86,kneeL:88,kneeR:88});return values}
function jointValues(person){return {...baseJoints(person.pose),...person.joints}}
function validJoints(person){if(person.joints===undefined)return true;if(!person.joints||typeof person.joints!=='object'||Array.isArray(person.joints))return false;return Object.entries(person.joints).every(([key,v])=>jointFields.some(([id,,lo,hi])=>id===key&&Number.isFinite(v)&&v>=lo&&v<=hi))}

const templates=filmShots.filter(q=>q.layout).map(q=>[q.id,q.name,q.chapter,q.description]);
const shotsData=new Map(filmShots.map(q=>[q.id,q]));
const initial=filmShots[0].layout,copy=x=>JSON.parse(JSON.stringify(x)),key='wudaoqiu-film-editor-v1',finite=Number.isFinite;
const aName=()=>s.roles[0],bName=()=>s.roles[1];
const isChild=k=>/小徒弟|童年/.test(s.roles[k==='a'?0:1]);
const motherOf={'085':'020','086':'041','088':'054'};
const coord=n=>finite(n)&&Math.abs(n)<=1e6;
function readLayout(raw){
  if(!raw||typeof raw!=='object')return null;
  const o=copy(raw), validPoint=p=>p&&coord(p.x)&&coord(p.y);
  if(!['a','b','c','t'].every(k=>validPoint(o[k]))||!Array.isArray(o.marks))return null;
  for(const k of ['a','b']){o[k].z??=0;if(!coord(o[k].z)||!finite(o[k].dir))return null}
  if(!coord(o.c.z)||!coord(o.t.z)||!finite(o.mm)||o.mm<4||o.mm>5000)return null;
  if(!Object.hasOwn(stageInfo,o.stage)||['a','b'].some(k=>!['stand','kneel','sit','lying'].includes(o[k].pose)))return null;
  if((o.showLabels!==undefined&&typeof o.showLabels!=='boolean')||!['a','b'].every(k=>validJoints(o[k])))return null;
  if(!o.marks.every(m=>m&&['ink','arrow','text'].includes(m.type)&&Array.isArray(m.pts)&&m.pts.length&&m.pts.every(validPoint)&&(m.type!=='text'||typeof m.text==='string')))return null;
  o.map??=copy(initial.map);
  if(!validPoint(o.map)||!finite(o.map.scale)||o.map.scale<.001||o.map.scale>2000)return null;
  if(!['a','b'].includes(o.follow))o.follow=null;
  if(!Array.isArray(o.roles)||o.roles.length!==2||!o.roles.every(v=>typeof v==='string')||typeof o.hidden!=='string'||!/^[ab]*$/.test(o.hidden))return null;
  if(!o.props||typeof o.props!=='object'||Array.isArray(o.props)||!Object.values(o.props).every(validPoint))return null;
  if(!finite(o.roll)||Math.abs(o.roll)>180||o.ratio&&!['16:9','21:9'].includes(o.ratio))return null;
  return o;
}
let s=copy(initial);try{s=readLayout(JSON.parse(localStorage.getItem(key)))||s}catch{}
let unit=34,ox=500,oy=349;
function syncMap(){unit=s.map.scale;ox=D/2-s.map.x*unit;oy=349+s.map.y*unit}
function gridStep(){let base=10**Math.floor(Math.log10(32/unit));return [1,2,5,10].map(v=>v*base).find(v=>v*unit>=31.99)}
function zoomAt(f,x=D/2,y=349){const worldX=(x-ox)/unit,worldY=(oy-y)/unit;const k=limit(unit*f,.001,2000);s.map={x:worldX-(x-D/2)/k,y:worldY+(y-349)/k,scale:k};change()}
function fitView(){const all=[...objects().map(pair=>pair[1]),...s.marks.flatMap(m=>m.pts)];let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;for(const v of all){l=Math.min(l,v.x);r=Math.max(r,v.x);b=Math.min(b,v.y);t=Math.max(t,v.y)}s.map={x:(l+r)/2,y:(b+t)/2,scale:limit(Math.min((D-128)/Math.max(5,r-l),(H-126)/Math.max(5,t-b)),.001,2000)};change()}

let mode='move',grab=null,active=null,pending=null,selected='b',history=[],saveTimer;function remember(){history.push(copy(s));if(history.length>70)history.shift();$('undo').disabled=false}

function xy(p){return [ox+p.x*unit,oy-p.y*unit]}function point(x,y){return{x,y}}const plane=(x,y)=>[(x-ox)/unit,(oy-y)/unit];const limit=(v,a,b)=>Math.max(a,Math.min(b,v));function pos(e){const r=plan.getBoundingClientRect();const [x,y]=plane((e.clientX-r.left)*D/r.width,(e.clientY-r.top)*H/r.height);return point(x,y)}
function line(g,a,b,col,w=2){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=col;g.lineWidth=w;g.stroke()}
function txt(g,text,x,y,col='#dbe3de',size=15){g.font=size+'px "Microsoft YaHei", sans-serif';g.fillStyle=col;g.fillText(text,x,y)}
function arr(g,a,b,col,width=3){line(g,a,b,col,width);const d=Math.atan2(b[1]-a[1],b[0]-a[0]);for(const sign of [-1,1])line(g,b,[b[0]-12*Math.cos(d+sign*.48),b[1]-12*Math.sin(d+sign*.48)],col,width)}
function ellipse(g,x,y,rx,ry,fill,stroke){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=1.3;g.stroke()}}
function paintPlan(g=pc,blank=false){
g.save();g.fillStyle='#202320';g.fillRect(0,0,D,H);
planSet(g);
const step=gridStep(),xmin=(0-ox)/unit,ymin=(oy-H)/unit;
for(let i=0,start=Math.ceil(xmin/step);i<=D/(step*unit)+1;i++){const n=start+i,x=ox+n*step*unit;if(x<25||x>D-22)continue;line(g,[x,25],[x,H-23],n===0?'#798c8777':'#b8cdc026',1);if(n%3===0)txt(g,String(+(n*step).toFixed(3)),x+3,H-13,'#93aaa4',12)}
for(let i=0,start=Math.ceil(ymin/step);i<=H/(step*unit)+1;i++){const n=start+i,y=oy-n*step*unit;if(y<25||y>H-23)continue;line(g,[25,y],[D-22,y],n===0?'#798c8777':'#b8cdc026',1);if(n%2===0)txt(g,String(+(n*step).toFixed(3)),8,y+4,'#93aaa4',12)}
txt(g,'+X',D-36,oy-8,'#c7d9d2',15);txt(g,'+Y',ox+7,24,'#c7d9d2',15);txt(g,'O',ox+6,oy+17,'#b8c9c0',12);
const cc=xy(s.c),tt=xy(s.t),angle=Math.atan2(tt[1]-cc[1],tt[0]-cc[0]),fov=Math.atan(18/s.mm),reach=Math.max(23*unit,Math.hypot(tt[0]-cc[0],tt[1]-cc[1])+Math.max(20,5*unit));const ends=[-1,1].map(a=>[cc[0]+reach*Math.cos(angle+a*fov),cc[1]+reach*Math.sin(angle+a*fov)]);if(!blank){g.beginPath();g.moveTo(...cc);ends.forEach(p=>g.lineTo(...p));g.closePath();g.fillStyle='#7db4d90c';g.fill();ends.forEach(p=>line(g,cc,p,'#88acd170',1.3));g.setLineDash([7,7]);line(g,cc,tt,'#9fc0e099',1.6);g.setLineDash([]);}


if(blank){g.restore();return}for(const k of ['a','b']){if(s.hidden.includes(k))continue;let p=s[k],[x,y]=xy(p),a=p.dir*rad;arr(g,[x,y],[x+32*Math.sin(a),y-32*Math.cos(a)],C[k],3);ellipse(g,x,y,13.5,13.5,C[k],'#151d1f');txt(g,k.toUpperCase(),x-5,y+5,'#142123',14);txt(g,(k==='a'?aName():bName())+(p.z?' ↑'+fmt(p.z)+' m':''),x+18,y+18,C[k],16)}
g.save();g.translate(...cc);g.rotate(angle);g.fillStyle=C.c;g.fillRect(-12,-9,20,18);g.beginPath();g.moveTo(8,-4);g.lineTo(17,-10);g.lineTo(17,10);g.lineTo(8,4);g.fill();g.restore();txt(g,'C 机位',cc[0]+13,cc[1]+23,C.c,15);
ellipse(g,...tt,10,10,'#192325',C.t);line(g,[tt[0]-14,tt[1]],[tt[0]+14,tt[1]],C.t,1.5);line(g,[tt[0],tt[1]-14],[tt[0],tt[1]+14],C.t,1.5);
for(const m of [...s.marks,...(active?[active]:[])]){const pts=m.pts.map(xy);if(m.type==='arrow')arr(g,pts[0],pts.at(-1),C.mark,3.5);else if(m.type==='text'){let [x,y]=pts[0];g.font='18px Microsoft YaHei';g.fillStyle='#162023dd';g.fillRect(x-3,y-20,g.measureText(m.text).width+8,25);txt(g,m.text,x,y,C.mark,18)}else{g.strokeStyle=C.mark;g.lineCap='round';g.lineJoin='round';g.lineWidth=3.5;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()}}
drawSelectedPiece(g);g.restore()}
const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera();scene.background=new T.Color('#cfcabf');scene.fog=new T.FogExp2('#c2bbae',.032);const group=new T.Group();scene.add(group);
const xyz=(x,y,z)=>new T.Vector3(x,z,-y);function mesh(geo,color,parent=group){const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.88,side:T.DoubleSide}));parent.add(m);return m}
function ball(parent,color,x,y,z,rx,ry,rz){const m=mesh(new T.SphereGeometry(1,24,18),color,parent);m.position.set(x,y,z);m.scale.set(rx,ry,rz);return m}
function box(parent,color,x,y,z,w,h,d){const m=mesh(new T.BoxGeometry(w,h,d),color,parent);m.position.set(x,y,z);return m}
function frustum(parent,color,x,y,z,rt,rb,h,n=22){const m=mesh(new T.CylinderGeometry(rt,rb,h,n),color,parent);m.position.set(x,y,z);return m}

const photoMaps={};
for(const [k,src] of Object.entries(photoSources))photoMaps[k]=new T.TextureLoader().load(src,()=>{if(typeof refresh==='function')refresh()});
for(const t of Object.values(photoMaps))t.colorSpace=T.SRGBColorSpace;
const extras=new T.Group();group.add(extras);
for(const [x,y] of [[-.54,0],[.72,-.25],[-.85,-.92],[.32,-1.42]]){
 frustum(extras,'#45494a',x,.88,-y,.23,.20,.94);
 ball(extras,'#89786c',x,1.51,-y,.13,.18,.13);
}
function pivot(parent,x,y,z){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function actorModel(k){
 const root=pivot(group,0,0,0),pelvis=pivot(root,0,.79,0),body=pivot(pelvis,0,.04,0),neck=pivot(body,0,.56,0);
 const coat=k==='b'?'#30302f':'#59554d',skin='#b08f79',hair=k==='b'?'#36332f':'#b8b5a9',shoe='#393633';
 frustum(pelvis,coat,0,.015,0,.19,.205,.19);frustum(body,coat,0,.23,0,.24,.185,.46);
 frustum(body,k==='b'?'#393533':'#736451',0,.04,0,.2,.201,.055);
 frustum(body,skin,0,.51,0,.07,.081,.16);ball(neck,skin,0,.118,-.023,.133,.165,.12);ball(neck,skin,0,.114,-.144,.025,.037,.035);
 ball(neck,hair,0,.217,.014,.141,.105,.13);ball(neck,hair,0,.314,.066,.068,.065,.065);
 for(const sign of [-1,1]){
 ball(neck,'#443b35',sign*.053,.145,-.128,.020,.009,.010);
 ball(neck,'#51433a',sign*.057,.17,-.124,.032,.009,.009);
 }ball(neck,'#875e52',0,.078,-.134,.034,.006,.011);
 const hat=frustum(neck,'#aa8d54',0,.31,0,.022,.34,.16,22);
 const prop=pivot(root,0,0,0);
 const baton=frustum(prop,'#836746',0,.62,0,.027,.028,1.85,8);
 const grip=frustum(prop,'#695543',0,.09,0,.026,.032,.18,8);
 const blade=box(prop,'#abaeaa',0,-.35,0,.062,.70,.015);
 const sprig=pivot(neck,.055,.079,-.14);
 const straw=frustum(sprig,'#be9b54',.07,0,0,.003,.004,.15,6);straw.rotation.z=-1.34;
 const head=ball(sprig,'#b89148',.15,.02,0,.029,.008,.008);head.rotation.z=.20;
 const rig={sprig,hat,prop,baton,grip,blade,hair:neck.children.filter(m=>m.isMesh&&m.material.color.getHexString()===new T.Color(hair).getHexString()),pelvis,body,neck,eye:pivot(neck,0,.15,-.12),legs:[],arms:[]};
 for(const [side,n] of [['L',-1],['R',1]]){
  const shoulder=pivot(body,n*.222,.393,0),elbow=pivot(shoulder,0,-.265,0);
  ball(shoulder,coat,0,-.12,0,.083,.164,.091);ball(elbow,coat,0,-.105,0,.069,.14,.078);ball(elbow,skin,0,-.253,-.012,.051,.079,.046);
  const hip=pivot(pelvis,n*.103,-.015,0),knee=pivot(hip,0,-.374,0),ankle=pivot(knee,0,-.337,0);
  ball(hip,coat,0,-.181,0,.109,.232,.119);ball(knee,coat,0,-.16,0,.084,.197,.089);ball(ankle,shoe,0,-.025,-.045,.083,.064,.144);
  rig.arms.push({side,n,shoulder,elbow});rig.legs.push({side,n,hip,knee,ankle})
 }
 root.userData=rig;return root
}
const people={a:actorModel('a'),b:actorModel('b')};
function placeActors(){for(const k of ['a','b']){
 const person=s[k],g=people[k],u=g.userData,j=jointValues(person);
 g.visible=!s.hidden.includes(k);g.scale.setScalar(isChild(k)?.72:(s.roles[k==='a'?0:1]==='金桂力士'?1.10:1));
 u.hat.visible=s.stage==='wheat'&&k==='b';u.sprig.visible=u.hat.visible;
 for(const m of u.hair)m.material.color.set(k==='a'&&s.stage==='today'?'#b8b5a9':'#393633');
 const longProp=(s.stage==='maple'||s.roles[k==='a'?0:1]==='旧日师父')&&k==='a',shortProp=s.stage==='wheat';
 u.blade.material.color.set(['054','055','088'].includes(shotId)?'#abaeaa':'#574941');u.prop.visible=longProp||shortProp;u.baton.visible=longProp;u.grip.visible=u.blade.visible=shortProp;
 const hand=u.arms[longProp?0:1].elbow;if(u.prop.parent!==hand)hand.add(u.prop);u.prop.position.set(0,-.25,-.015);
 u.prop.rotation.set(longProp?-.15:.48,0,longProp?.20:1.12);
 g.position.copy(xyz(person.x,person.y,person.z));g.rotation.y=-person.dir*rad;
 u.body.rotation.set(-j.lean*rad,-j.twist*rad,-j.tilt*rad,'YXZ');u.neck.rotation.set(-j.nod*rad,-j.look*rad,0,'YXZ');
 for(const {side,n,shoulder,elbow} of u.arms){
  shoulder.rotation.set(j['arm'+side]*rad,-n*j['swing'+side]*rad,n*j['spread'+side]*rad,'ZYX');elbow.rotation.x=j['elbow'+side]*rad
 }
 let lowest=0;u.pelvis.position.y=0;
 for(const {side,n,hip,knee,ankle} of u.legs){
  const flex=j['hip'+side]*rad,bend=j['knee'+side]*rad,spread=j['wide'+side]*rad;
  hip.rotation.set(flex,0,n*spread,'ZXY');knee.rotation.x=-bend;
  ankle.rotation.x=Math.min(Math.PI/2,Math.max(-Math.PI/2,bend-flex));
  const ky=-.015-.374*Math.cos(flex)*Math.cos(spread);
  const ay=ky-.337*Math.cos(flex-bend)*Math.cos(spread);
  lowest=Math.min(lowest,ky-.078,ay-.095)
 }
 u.pelvis.position.y=-lowest;
 if(person.pose==='lying'){g.rotation.order='YXZ';g.rotation.x=Math.PI/2;g.position.y+=.21;g.translateY(-1.50)}
 else g.rotation.x=0;
 placeShadow(k)
}}
scene.add(new T.HemisphereLight('#f8efdf','#aa9e89',2.0));const sun=new T.DirectionalLight('#ffefce',1.7);sun.position.set(-5,10,6);scene.add(sun);
let gl=null;try{gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});gl.setSize(1050,450,false)}catch{}
const footShadows={};
if(gl){
 const stamp=document.createElement('canvas');stamp.width=stamp.height=96;
 const ctx=stamp.getContext('2d'),gradient=ctx.createRadialGradient(48,48,0,48,48,48);
 gradient.addColorStop(0,'rgba(13,30,31,.8)');gradient.addColorStop(.4,'rgba(19,36,35,.4)');gradient.addColorStop(1,'rgba(20,36,36,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
 const texture=new T.CanvasTexture(stamp);
 for(const k of ['a','b']){
   const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
   shadow.rotation.x=-Math.PI/2;group.add(shadow);footShadows[k]=shadow;
 }
}
function placeShadow(k){const shadow=footShadows[k];if(!shadow)return;
 const p=s[k];shadow.visible=!s.hidden.includes(k);shadow.position.copy(xyz(p.x,p.y,.025));
 const spread=Math.min(1.5,p.z*.22);shadow.scale.set(.75+spread,.49+spread,1);shadow.material.opacity=.62/(1+.28*p.z)
}
const frame=document.createElement('canvas');frame.width=1050;frame.height=450;$('view').append(frame);const fg=frame.getContext('2d');let W=1050,V=450;
function software(){const triangles=[];const v=new T.Vector3(),mvp=new T.Matrix4(),pv=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);scene.traverseVisible(o=>{if(!o.isMesh)return;const geom=o.geometry,attr=geom.attributes.position,index=geom.index;mvp.multiplyMatrices(pv,o.matrixWorld);const ps=[];for(let i=0;i<attr.count;i++){v.fromBufferAttribute(attr,i).applyMatrix4(mvp);ps.push([(.5+.5*v.x)*W,(.5-.5*v.y)*V,v.z])}const count=index?index.count:attr.count;const color=o.material.color.getStyle();for(let j=0,stride=geom.attributes.color?12:3;j<count;j+=stride){let p=ps[index?index.getX(j):j],q=ps[index?index.getX(j+1):j+1],r=ps[index?index.getX(j+2):j+2];if([p,q,r].some(v=>v[2]<-1||v[2]>1))continue;const shade=geom.attributes.color?new T.Color().fromBufferAttribute(geom.attributes.color,j).getStyle():color;triangles.push([p,q,r,shade,(p[2]+q[2]+r[2])/3])}});triangles.sort((a,b)=>b[4]-a[4]);fg.fillStyle='#768588';fg.fillRect(0,0,W,V);for(const [p,q,r,c] of triangles){fg.beginPath();fg.moveTo(p[0],p[1]);fg.lineTo(q[0],q[1]);fg.lineTo(r[0],r[1]);fg.closePath();fg.fillStyle=c;fg.fill()}}
function cameraFrame(){updateSet();
 const wide=s.ratio!=='16:9';const height=wide?450:576,width=wide?1050:1024;
 if(frame.width!==width||frame.height!==height){W=frame.width=width;V=frame.height=height;if(gl)gl.setSize(W,V,false)}
 if(s.stage==='edit'){fg.fillStyle='#000';fg.fillRect(0,0,W,V);if(shotId==='094'||s.card==='title'){fg.fillStyle='#eae3d5';fg.font='52px serif';fg.textAlign='center';fg.fillText('五 道 秋',W/2,V/2+17);fg.textAlign='left'}return}
 camera.position.copy(xyz(s.c.x,s.c.y,s.c.z));let look=xyz(s.t.x,s.t.y,s.t.z);if(look.distanceTo(camera.position)<.001)look.z-=.001;camera.up.set(0,1,0);camera.lookAt(look);camera.rotateZ(s.roll*rad);camera.aspect=W/V;camera.near=.035;const range=camera.position.distanceTo(look);camera.far=Math.max(300,range+camera.position.length()+300);scene.fog.density=.0024/(1+range/150);camera.fov=2*Math.atan(18/(s.mm*camera.aspect))/rad;camera.updateProjectionMatrix();scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
if(gl){gl.render(scene,camera);fg.drawImage(gl.domElement,0,0)}else software();
if($('guide').checked){for(const n of [1,2]){line(fg,[W*n/3,0],[W*n/3,V],'#ffffff66',1);line(fg,[0,V*n/3],[W,V*n/3],'#ffffff66',1)}}}
const settings=[{k:'roll',name:'水平横倾',min:-45,max:45,step:.5,unit:'°'},
 {k:'mm',name:'焦距',min:4,max:5000,step:1,unit:'mm',log:true},
 {k:'cz',name:'机位高度',min:-10,max:100,step:.1,unit:'m'},
 {k:'tz',name:'注视高度',min:-10,max:100,step:.1,unit:'m'},
 {k:'az',name:'人物离地高度',min:0,max:30,step:.05,unit:'m'},
 {k:'dir',name:'人物朝向',min:-180,max:180,step:1,unit:'°'}];
function angle180(n){return ((n%360+540)%360)-180}
function gv(k){return k==='roll'?s.roll:k==='cz'?s.c.z:k==='tz'?s.t.z:k==='mm'?s.mm:k==='az'?s[selected].z:angle180(s[selected].dir)}
function eyeHeight(k){return (s[k].pose==='kneel'?1.16:1.52)*(isChild(k)?.72:1)}
function eye(){if(s.follow){const v=people[s.follow].userData.eye.getWorldPosition(new T.Vector3());Object.assign(s.t,{x:v.x,y:-v.z,z:v.y})}}
function sv(k,v){
 if(k==='roll')s.roll=v;else if(k==='cz')s.c.z=v;
 else if(k==='tz'){s.follow=null;s.t.z=v}
 else if(k==='az')s[selected].z=v;
 else if(k==='dir')s[selected].dir=angle180(v);
 else{if($('match').checked&&v!==s.mm){const ratio=v/s.mm;for(const axis of ['x','y','z'])s.c[axis]=s.t[axis]+(s.c[axis]-s.t[axis])*ratio}s.mm=v}
}
for(const d of settings){
 const {k,name,min,max,step,unit:u,log}=d;
 const row=document.createElement('div');row.className='slide';
 row.innerHTML='<label for="'+k+'">'+name+'</label><span class="entry"><input type="number" aria-label="'+name+'数值" id="'+k+'num" step="any">'+u+'</span><input type="range" id="'+k+'">';
 $('vars').append(row);
 const slider=$(k),number=$(k+'num');
 slider.min=log?0:min;slider.max=log?1000:max;slider.step=log?1:step;
 slider.onpointerdown=remember;
 slider.onkeydown=e=>{if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))remember()};
 slider.oninput=()=>{const val=log?Math.round(min*(max/min)**(+slider.value/1000)):+slider.value;sv(k,val);change()};
 number.onchange=()=>{const v=number.valueAsNumber;if(!finite(v)||(k==='mm'&&(v<min||v>max))||(k==='az'&&v<0)||!coord(v)){number.value=gv(k);$('status').textContent=k==='mm'?'焦距可输入 4 至 5000 mm':'请输入有效高度或角度';return}remember();sv(k,v);change()};
}
for(const [name,k] of [['机位','c'],['注视点','t'],['主角','a'],['搭档','b']]){
 const row=document.createElement('div');row.innerHTML='<b>'+name+'</b>';
 for(const axis of ['x','y']){const label=document.createElement('label');label.textContent=axis.toUpperCase();const input=document.createElement('input');input.type='number';input.step='any';input.id=k+axis;input.setAttribute('aria-label',name+' '+axis.toUpperCase());input.onchange=()=>{const v=input.valueAsNumber;if(!coord(v)){input.value=s[k][axis];return}remember();if(k==='t')s.follow=null;s[k][axis]=v;change()};label.append(input);row.append(label)}
 $('positions').append(row);
}
$('actor').value=selected;

function coords(p){return [p.x,p.y,...(p.z===undefined?[]:[p.z])].map(fmt).join(', ')}
for(const [el,fn] of [['pose',v=>{s[selected].pose=v;delete s[selected].joints}],['stage',v=>{s.stage=v;s.hidden=v==='edit'?'ab':'';s.props={};s.roles=copy(filmShots.find(q=>q.layout?.stage===v).layout.roles);s.crowd=null;delete s.door}]])$(el).onchange=e=>{remember();fn(e.target.value);change()};
const jointPart=$('jointPart'),jointRows=new Map();
for(const [key,[name]] of Object.entries(jointGroups)){jointPart.add(new Option(name,key))}
function showJointPart(){
 const panel=$('jointFields');panel.replaceChildren();jointRows.clear();
 for(const [id,label,min,max] of jointGroups[jointPart.value][1]){
  const row=document.createElement('label');row.className='boneRow';const span=document.createElement('span');span.textContent=label;
  const slider=document.createElement('input');slider.type='range';slider.id='joint-'+id;slider.min=min;slider.max=max;slider.step=1;
  const out=document.createElement('output');jointRows.set(id,[slider,out]);
  slider.onpointerdown=remember;slider.onkeydown=e=>{if(!e.repeat&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))remember()};
  slider.oninput=()=>{const p=s[selected];p.joints={...p.joints,[id]:+slider.value};change()};
  row.append(span,slider,out);panel.append(row)
 }
}
function syncJointUI(){const values=jointValues(s[selected]);for(const [id,[slider,out]] of jointRows){slider.value=values[id];out.value=values[id]+'°'}
 $('rigWho').textContent=selected==='a'?'A '+aName():'B '+bName();$('pillarSwitch').checked=s.showLabels!==false
}
jointPart.onchange=()=>{showJointPart();syncJointUI()};showJointPart();
$('resetJoints').onclick=()=>{remember();delete s[selected].joints;change()};
$('pillarSwitch').onchange=e=>{remember();s.showLabels=e.target.checked;change()};

const setsSelect=$('piece');
function activePart(){return getSet(s.stage).parts.find(p=>p.id===setsSelect.value)}
function drawSelectedPiece(ctx){
 const p=activePart();if(!p)return;const [x,y]=xy(posOf(p));
 ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(x-10,y-10,20,20)
}
function syncPieces(){
 if(setsSelect.dataset.stage===s.stage)return;
 setsSelect.dataset.stage=s.stage;setsSelect.replaceChildren(new Option('选择地标',''));
 const names={col:'廊柱',beam:'横梁',roof:'廊顶',maple:'红枫',rock:'坡石',gold:'桂树',field:'麦田',sw:'南墙西段',se:'南墙东段'};const counts={};
 for(const p of getSet(s.stage).parts){const type=p.id.match(/^[a-z]+/)[0],label=names[type]||'地标';counts[type]=(counts[type]||0)+1;setsSelect.add(new Option(p.label||label+' '+counts[type],p.id))}
}
setsSelect.onchange=()=>paintPlan();
for(const [id,st] of Object.entries(stageInfo)){
 $('filter').add(new Option(st.name,id));$('stage').add(new Option(st.name,id));
}
$('ratio').onchange=e=>{remember();s.ratio=e.target.value;change()};
$('actorVisible').onchange=e=>{remember();s.hidden=s.hidden.replace(selected,'')+(e.target.checked?'':selected);if(s.follow===selected&&!e.target.checked)s.follow=null;change()};
function refresh(){
 document.querySelector('main').classList.toggle('editing-card',s.stage==='edit');
 syncPieces();placeActors();syncJointUI();$('stage').value=s.stage;$('pose').value=s[selected].pose;
 $('actor').options[0].text=$('legendA').textContent='A '+aName();$('actor').options[1].text=$('legendB').textContent='B '+bName();
 $('actorVisible').checked=!s.hidden.includes(selected);$('ratioNote').textContent=$('ratio').value=s.ratio||'21:9';
 $('ref').hidden=!stageInfo[s.stage].ref;if(stageInfo[s.stage].ref)$('ref').href=stageInfo[s.stage].ref;
 eye();syncMap();paintPlan();cameraFrame();
 for(const d of settings){const v=gv(d.k),el=$(d.k);
 if(!d.log){el.min=Math.min(d.min,v);el.max=Math.max(d.max,v)}
 el.value=d.log?1000*Math.log(v/d.min)/Math.log(d.max/d.min):v;
 if(document.activeElement!==$(d.k+'num'))$(d.k+'num').value=+v.toFixed(3)}
 for(const k of ['c','t','a','b'])for(const axis of ['x','y']){const el=$(k+axis);if(document.activeElement!==el)el.value=+s[k][axis].toFixed(3)}
 $('gridScale').textContent='XY 地面 · 每格 '+gridStep()+' m';
 $('readout').textContent='C ('+coords(s.c)+')　镜头至注视点 '+fmt(Math.hypot(s.c.x-s.t.x,s.c.y-s.t.y,s.c.z-s.t.z))+' m　人物水平间距 '+fmt(Math.hypot(s.a.x-s.b.x,s.a.y-s.b.y))+' m';
}
function change(){refresh();persist()}

function objects(){
 const picked=activePart(),items=[['c',s.c],['t',s.t],...['a','b'].filter(k=>!s.hidden.includes(k)).map(k=>[k,s[k]])];
 if(picked){s.props[picked.id]??={x:picked.x,y:picked.y};items.unshift(['set',s.props[picked.id]])}return items
}
$('actor').onchange=e=>{selected=e.target.value;refresh()};$('aim').onclick=()=>{remember();s.follow=selected;eye();change()};$('both').onclick=()=>{remember();s.a.dir=Math.atan2(s.b.x-s.a.x,s.b.y-s.a.y)/rad;s.b.dir=angle180(s.a.dir+180);change()};
function setMode(v){mode=v;plan.style.cursor=v==='pan'?'grab':'crosshair';document.querySelectorAll('[data-mode]').forEach(el=>el.classList.toggle('on',el.dataset.mode===v))}
$('modes').onclick=e=>{if(e.target.dataset.mode)setMode(e.target.dataset.mode)};
let mapDrag=null;
function startMapPan(e){mapDrag={id:e.pointerId,px:e.clientX,py:e.clientY,cx:s.map.x,cy:s.map.y};plan.setPointerCapture(e.pointerId);plan.style.cursor='grabbing'}
$('panMap').onclick=()=>setMode('pan');$('zoomIn').onclick=()=>zoomAt(1.5);$('zoomOut').onclick=()=>zoomAt(1/1.5);
$('fit').onclick=fitView;$('hall').onclick=()=>{s.map={x:0,y:0,scale:Math.min(830/stageInfo[s.stage].width,565/stageInfo[s.stage].depth)};change()};
plan.addEventListener('wheel',e=>{e.preventDefault();if(grab||active||mapDrag)return;const r=plan.getBoundingClientRect();zoomAt(Math.exp(-Math.max(-600,Math.min(600,e.deltaY*(e.deltaMode===1?16:1)))*.002),(e.clientX-r.left)*D/r.width,(e.clientY-r.top)*H/r.height)},{passive:false});
$('tele').onclick=()=>{
 remember();
 const actor=s[selected];
 const dx=s.c.x-actor.x,dy=s.c.y-actor.y,len=Math.hypot(dx,dy);
 const h=eyeHeight(selected)+.25,dist=Math.max(60,h*1.3*240*(W/V)/36);
 const center=actor.z+h*.5+.1;
 s.follow=null;s.t={x:actor.x,y:actor.y,z:center};s.mm=240;
 s.c={x:actor.x+dist*(len>.001?dx/len:0),y:actor.y+dist*(len>.001?dy/len:-1),z:center};
 fitView();
};
$('back').onclick=()=>{remember();let d=['x','y','z'].map(k=>s.c[k]-s.t[k]),len=Math.hypot(...d);if(len<.001){d=[0,-1,0];len=1}['x','y','z'].forEach((k,i)=>s.c[k]+=10*d[i]/len);fitView()};
plan.onpointerdown=e=>{if(grab||active||mapDrag||e.button!==0)return;const p=pos(e);if(mode==='pan'||e.shiftKey){startMapPan(e);return}if(mode==='text'){pending=p;$('words').value='';$('modal').returnValue='cancel';$('modal').showModal();$('words').focus();return}
if(mode==='move'){const items=objects(),nameHit=items.find(([k,v])=>{
 if(k!=='a'&&k!=='b')return false;
 const dx=(p.x-v.x)*unit,dy=(v.y-p.y)*unit;pc.save();pc.font='16px Microsoft YaHei';const w=pc.measureText(k==='a'?aName():bName()).width;pc.restore();
 return dx>=18&&dx<=20+w&&dy>=4&&dy<=23
 });const close=nameHit||items.map(([k,v])=>[k,v,Math.hypot(p.x-v.x,p.y-v.y)]).sort((a,b)=>a[2]-b[2]).find(row=>row[2]*unit<(row[0][0]==='h'?Math.min(34,Math.max(5,unit)):20));if(!close){startMapPan(e);return}remember();if(close[0]==='t')s.follow=null;grab={id:e.pointerId,obj:close[1],dx:close[1].x-p.x,dy:close[1].y-p.y};if(['a','b'].includes(close[0])){$('actor').value=selected=close[0]}}
else{remember();active={type:mode,pts:[p,p],id:e.pointerId}}plan.setPointerCapture(e.pointerId);refresh()};
plan.onpointermove=e=>{const p=pos(e);if(mapDrag?.id===e.pointerId){const r=plan.getBoundingClientRect();s.map.x=mapDrag.cx-(e.clientX-mapDrag.px)*D/r.width/unit;s.map.y=mapDrag.cy+(e.clientY-mapDrag.py)*H/r.height/unit;syncMap();paintPlan();persist();return}if(grab?.id===e.pointerId){grab.obj.x=p.x+grab.dx;grab.obj.y=p.y+grab.dy;change()}else if(active?.id===e.pointerId){if(active.type==='arrow')active.pts[1]=p;else if(Math.hypot(active.pts.at(-1).x-p.x,active.pts.at(-1).y-p.y)>.045)active.pts.push(p);paintPlan()}};
function release(e){if(mapDrag?.id===e.pointerId){mapDrag=null;plan.style.cursor=mode==='pan'?'grab':'crosshair'}if(grab?.id===e.pointerId)grab=null;if(active?.id===e.pointerId){delete active.id;s.marks.push(active);active=null}change()}plan.onpointerup=release;plan.onpointercancel=release;
$('modal').onclose=()=>{const v=$('words').value.trim();if($('modal').returnValue==='ok'&&pending&&v){remember();s.marks.push({type:'text',text:v,pts:[pending]});change()}pending=null};
$('undo').onclick=()=>{if(!history.length)return;s=history.pop();$('undo').disabled=!history.length;change()};$('guide').onchange=refresh;
function blobDown(blob,file){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function png(canvas,name){canvas.toBlob(b=>{if(b)blobDown(b,name+'.png')},'image/png')}
function planSheet(blank=false){const z=document.createElement('canvas');z.width=1200;z.height=924;const g=z.getContext('2d');g.fillStyle='#192325';g.fillRect(0,0,z.width,z.height);txt(g,(blank?stageInfo[s.stage].name:shotTitle())+' ／ 俯视平面',24,33,'#e8efe9',23);g.save();g.translate(0,45);g.scale(1.2,1.2);paintPlan(g,blank);g.restore();txt(g,blank?'手绘底图　｜　本场中心为原点 · 每格 '+gridStep()+' m · +Z 向上':'A '+aName()+'　　B '+bName()+'　　C 摄像机　　⊕ 注视点　　 每格 '+gridStep()+' m　｜　+Z 向上',26,913,'#cbd7d2',17);return z}
function downloadBoard(){const z=document.createElement('canvas');z.width=2400;z.height=1050;const g=z.getContext('2d');g.fillStyle='#172021';g.fillRect(0,0,z.width,z.height);g.drawImage(planSheet(),8,16,1190,916);txt(g,shotTitle()+' ／ 摄像机取景',1220,52,'#e8efe9',26);g.drawImage(frame,1220,72,1155,1155*V/W);
txt(g,(s.ratio||'21:9')+'　　'+s.mm+' mm　　机位高 '+fmt(s.c.z)+' m　　注视高 '+fmt(s.t.z)+' m',1220,737,'#c2d1c9',24);txt(g,'机位 XYZ ('+coords(s.c)+')　　注视点 XYZ ('+coords(s.t)+')',1220,789,'#c2d1c9',21);txt(g,'A '+aName()+' ('+coords(s.a)+')　　B '+bName()+' ('+coords(s.b)+')',1220,839,'#c2d1c9',21);txt(g,'水平间距 '+fmt(Math.hypot(s.a.x-s.b.x,s.a.y-s.b.y))+' m　　平面与取景使用同一套空间坐标',1220,890,'#c2d1c9',20);const chars=Array.from($('shotDesc').value.trim());let row='',y=944;g.font='19px Microsoft YaHei';for(const ch of chars){if(ch==='\n'||g.measureText(row+ch).width>1125){txt(g,row,1220,y,'#d4dfd9',19);row='';y+=24;if(y>1020)break}if(ch!=='\n')row+=ch}if(row&&y<=1020)txt(g,row,1220,y,'#d4dfd9',19);png(z,exportName()+'_平面和机位参考')}
$('board').onclick=downloadBoard;$('planPng').onclick=()=>png(planSheet(),exportName()+'_站位平面');$('take').onclick=()=>png(frame,exportName()+'_机位取景');
frame.style.touchAction='none';frame.style.cursor='grab';let pan=null;
frame.onpointerdown=e=>{if(e.button!==0||pan)return;remember();s.follow=null;const dx=s.t.x-s.c.x,dy=s.t.y-s.c.y,dz=s.t.z-s.c.z;pan={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:Math.atan2(dx,dy),pitch:Math.atan2(dz,Math.hypot(dx,dy)),dist:Math.max(.5,Math.hypot(dx,dy,dz))};frame.setPointerCapture(e.pointerId);frame.style.cursor='grabbing'};
frame.onpointermove=e=>{if(!pan||pan.id!==e.pointerId)return;const r=frame.getBoundingClientRect(),yaw=pan.yaw-(e.clientX-pan.x)/r.width*2*Math.atan(18/s.mm),pitch=limit(pan.pitch+(e.clientY-pan.y)/r.height*2*Math.atan(18/(s.mm*W/V)),-Math.PI/2+.0001,Math.PI/2-.0001),dist=pan.dist*Math.cos(pitch);s.t.x=s.c.x+Math.sin(yaw)*dist;s.t.y=s.c.y+Math.cos(yaw)*dist;s.t.z=s.c.z+pan.dist*Math.sin(pitch);change()};
frame.onpointercancel=frame.onpointerup=e=>{if(pan?.id===e.pointerId){pan=null;frame.style.cursor='grab'}};
$('blank').onclick=()=>png(planSheet(true),stageInfo[s.stage].name+'_手绘底图');

const shelfKey=key+'/shots/', activeKey=key+'/current-shot';
const catalog=new Map(templates.map(([id,name,group,description])=>[id,{id,name,group,description,draft:null,saved:null}]));
const seed=copy(s);
let shotId='001';
function safeData(data){try{return JSON.parse(data)}catch{return null}}
function validId(id){return typeof id==='string'&&/^(?:[0-9]{3}|X-[a-zA-Z0-9-]{1,64})$/.test(id)}
function checkedSnap(v){
 if(!v||typeof v.name!=='string'||typeof v.description!=='string')return null;
 const layout=readLayout(v.layout);
 return layout?{name:v.name.slice(0,80),description:v.description.slice(0,2500),layout,actor:v.actor==='a'?'a':'b',guide:!!v.guide,match:!!v.match}:null;
}

function shotLayout(id,base){return copy(shotsData.get(id)?.layout||base)}
function filterAllows(r){return !$('filter').value||(r.draft?.layout||r.saved?.layout||shotsData.get(r.id)?.layout)?.stage===$('filter').value}
$('filter').onchange=()=>{stash();const r=[...catalog.values()].find(filterAllows);if(r)showShot(r.id);else{$('filter').value='';listShots()}};
$('matchShot').onclick=()=>{
 const previous=catalog.get(motherOf[shotId]);if(!previous)return;remember();
 const v=previous.draft?.layout||previous.saved?.layout||shotsData.get(previous.id).layout;
 for(const k of ['c','t','mm','roll'])s[k]=copy(v[k]);s.ratio=v.ratio||'21:9';s.follow=null;change()
};
function decodeRecord(v){
 if(!v||!validId(v.id)||(!catalog.has(v.id)&&!v.id.startsWith('X-')))return null;
 const preset=catalog.get(v.id),draft=v.draft?checkedSnap(v.draft):null,saved=v.saved?checkedSnap(v.saved):null;
 if((v.draft&&!draft)||(v.saved&&!saved)||(!draft&&!saved&&!preset))return null;
 return {id:v.id,name:preset?.name||draft?.name||saved?.name||'补充镜头',description:preset?.description||'',group:preset?.group||'补充镜头',draft,saved};
}
try{
 for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i);if(!k?.startsWith(shelfKey))continue;
   const rec=decodeRecord(safeData(localStorage.getItem(k)));if(rec&&k===shelfKey+rec.id)catalog.set(rec.id,rec);
 }
 const id=localStorage.getItem(activeKey);if(catalog.has(id))shotId=id;
}catch{}
function record(){return catalog.get(shotId)}
function numberOf(id){return id.startsWith('X-')?'补镜':id}
function shotTitle(){return numberOf(shotId)+' '+($('shotName').value.trim()||record().name)}
function exportName(){return shotTitle().replace(/[<>:"/\\|?*\x00-\x1F]/g,'_').slice(0,70)}
function captureShot(){return {name:$('shotName').value,description:$('shotDesc').value,layout:copy(s),actor:selected,guide:$('guide').checked,match:$('match').checked}}
function same(a,b){return !!a&&!!b&&JSON.stringify(a)===JSON.stringify(b)}
function writeRec(rec){try{localStorage.setItem(shelfKey+rec.id,JSON.stringify(rec));return true}catch{$('status').textContent='本机存储不可用，请导出镜头文件';return false}}
function stash(){clearTimeout(saveTimer);const r=record();r.draft=captureShot();writeRec(r);shotState()}
function persist(){clearTimeout(saveTimer);saveTimer=setTimeout(stash,150)}
function shotState(){const r=record();$('shotState').textContent=r.saved?(same(r.draft,r.saved)?'已保存':'已保存 · 有新调整'):'待保存';$('restoreShot').disabled=!r.saved||same(r.draft,r.saved);$('shotCount').textContent=[...catalog.values()].filter(r=>r.saved).length+'/'+catalog.size+' 镜已保存'}
function listShots(){
 const list=$('shots');list.replaceChildren();const groups=new Map();
 for(const r of catalog.values()){
   if(!filterAllows(r))continue;const groupName=r.group;if(!groups.has(groupName)){const el=document.createElement('optgroup');el.label=groupName;groups.set(groupName,el);list.append(el)}
   const o=document.createElement('option');o.value=r.id;o.textContent=(r.saved?'✓ ':'')+numberOf(r.id)+'　'+(r.draft?.name||r.saved?.name||r.name);
   groups.get(groupName).append(o);
 }
 list.value=shotId;
}
function showShot(id,base=seed){
clearTimeout(saveTimer);shotId=id;const r=record();let v=r.draft||r.saved;if(!v)v={name:r.name,description:r.description,layout:shotLayout(id,base),actor:'a',guide:false,match:false};
 s=copy(v.layout);selected=$('actor').value=v.actor;$('guide').checked=v.guide;$('match').checked=v.match;
 $('shotName').value=v.name;$('shotDesc').value=v.description;history=[];$('undo').disabled=true;
 try{localStorage.setItem(activeKey,id)}catch{}
 if(!filterAllows(r))$('filter').value='';
 const q=shotsData.get(id);$('timecode').textContent=q?q.tc+' · '+q.duration:'补充镜头';
 $('matchShot').hidden=!motherOf[id];$('matchShot').textContent='套用 '+(motherOf[id]||'')+' 当前机位';
 if(id==='094')s.card='title';refresh();stash();listShots();
}
function switchShot(id){if(id===shotId||!catalog.has(id))return;stash();showShot(id,s)}
function downloadJson(data,filename){blobDown(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),filename)}
function saveCurrent(){
 if(!$('shotName').value.trim()){ $('shotName').setCustomValidity('请输入镜头名称');$('shotName').reportValidity();return }
 $('shotName').value=$('shotName').value.trim();stash();
 const r=record();r.saved=copy(r.draft);const local=writeRec(r);listShots();shotState();
 downloadJson({scene:'五道秋·逐镜排位',version:2,unit:'m',shot:{id:r.id,name:r.saved.name,description:r.saved.description,actor:selected,guide:r.saved.guide,match:r.saved.match},layout:r.saved.layout},exportName()+'_机位.json');
 $('status').textContent=local?'已保存 '+shotTitle()+'，并导出单镜 JSON':'单镜 JSON 已导出，本机存储不可用';
}
$('shots').onchange=e=>switchShot(e.target.value);
$('nextShot').onclick=()=>{const ids=[...catalog.values()].filter(filterAllows).map(r=>r.id),i=ids.indexOf(shotId);if(i+1<ids.length)switchShot(ids[i+1]);else $('status').textContent='已到最后一个镜头'};
$('newShot').onclick=()=>{stash();const id='X-'+crypto.randomUUID(),name='补充镜头 '+([...catalog.keys()].filter(k=>k.startsWith('X-')).length+1);catalog.set(id,{id,name,description:'',group:'补充镜头',draft:null,saved:null});showShot(id,s);$('shotName').focus();$('shotName').select()};
$('restoreShot').onclick=()=>{const r=record();if(r.saved&&confirm('恢复本镜上次保存的名称、描述和机位？')){r.draft=copy(r.saved);showShot(r.id)}};
$('shotName').oninput=()=>{$('shotName').setCustomValidity('');persist()};$('shotName').onchange=()=>{stash();listShots()};
$('shotDesc').oninput=persist;
$('guide').onchange=()=>{refresh();persist()};$('match').onchange=persist;$('actor').addEventListener('change',persist);
$('saveShot').onclick=saveCurrent;
$('save').onclick=()=>{stash();downloadJson({format:'wudaoqiu-location-book',version:1,active:shotId,shots:[...catalog.values()].map(r=>r.draft||r.saved?r:{...r,draft:{name:r.name,description:r.description,layout:shotLayout(r.id,initial),actor:'a'}})},'五道秋_新排镜头整组.json')};
window.addEventListener('pagehide',stash);
function importJson(obj){
 if(obj?.format==='wudaoqiu-location-book'){
   if(obj.version!==1||!Array.isArray(obj.shots)||!obj.shots.length)throw Error();
   const rows=obj.shots.map(decodeRecord),ids=new Set(rows.map(r=>r?.id));if(rows.includes(null)||ids.size!==rows.length||!ids.has(obj.active))throw Error();
   if(!confirm('载入整组镜头？文件中有内容的同号镜头将替换本机版本。'))return false;
   stash();for(const r of rows){if(r.saved||r.draft){catalog.set(r.id,r);writeRec(r)}}
   showShot(obj.active);return true;
 }
 if(obj?.scene!=='五道秋·逐镜排位'||![1,2].includes(obj?.version))throw Error();
 const l=readLayout(obj.layout);if(!l)throw Error();
 if(!obj.shot){remember();s=l;change();stash();return true}
 const id=obj.shot.id,v=checkedSnap({...obj.shot,layout:l});
 if(!v||!validId(id)||(!catalog.has(id)&&!id.startsWith('X-')))throw Error();
 stash();const r=catalog.get(id)||{id,name:v.name,description:v.description,group:'补充镜头'};
 if((r.saved||r.draft)&&!same(r.draft,v)&&!confirm('用文件中的版本载入 '+numberOf(id)+' '+v.name+'？'))return false;
 r.saved=copy(v);r.draft=v;catalog.set(id,r);showShot(id);return true;
}
$('import').onclick=()=>$('loadfile').click();
$('loadfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(importJson(JSON.parse(await f.text())))$('status').textContent='已载入 '+f.name}catch{$('status').textContent='未能载入，请选择有效的机位或整组镜头 JSON'}e.target.value=''};
const params=new URLSearchParams(location.search);
const wanted=params.get('shot'),filter=params.get('stage');
if(Object.hasOwn(stageInfo,filter))$('filter').value=filter;
const first=[...catalog.values()].find(filterAllows)?.id;
showShot(catalog.has(wanted)?wanted:(filter&&first?first:shotId));

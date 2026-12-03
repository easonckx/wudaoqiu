// 场地尺寸与镜头共用米制坐标。北为 +Y，三维场景的竖向为 Z。
const stageInfo = {
 today: {name:'今日武馆', width:14, depth:21, sky:'#e4d2a7', floor:'#a8987e', ref:'../index.html#today'},
 rain: {name:'雨夜旧馆', width:14, depth:21, sky:'#505d6c', floor:'#6e5648', ref:'../逐镜导演脚本_完整审阅稿.html'},
 maple: {name:'枫林山径', width:26, depth:36, sky:'#dfc5a5', floor:'#94694e', ref:'../index.html#maple'},
 gold: {name:'金桂长街', width:17, depth:36, sky:'#e2cf9e', floor:'#bd9350', ref:'../index.html#gold'},
 wheat: {name:'麦浪田埂', width:32, depth:44, sky:'#d8d8c6', floor:'#ab8750', ref:'../index.html#wheat'},
 edit: {name:'剪辑台', width:10, depth:10, sky:'#101212', floor:'#191c1c'}
};
const stageCache=new Map();
let building,part;
function piece(id,label,x,y,w,d,color,make,curve=false){
 const group=new T.Group();building.root.add(group);
 part={id,label,x,y,w,d,color,curve,group};
 building.parts.push(part);make();
}
// 这些局部模型都以布景中心为原点。
function slab(x,y,z,w,d,h,color){
 return box(part.group,color,x,z,-y,w,h,d)
}
function stem(x,y,z,r,h,col,rt=r,n=8){
 return frustum(part.group,col,x,z+h/2,-y,rt,r,h,n)
}
function crown(x,y,z,w,d,h,col){
 const m=mesh(new T.IcosahedronGeometry(1,0),col,part.group);
 m.position.copy(xyz(x,y,z));m.scale.set(w,h,d);return m
}
function simple(id,label,x,y,w,d,h,color,z=0){
 piece(id,label,x,y,w,d,color,()=>slab(0,0,z+h/2,w,d,h,color))
}
function tree(id,label,x,y,color,r=1.6){
 piece(id,label,x,y,2*r,2*r,color,()=>{
  stem(0,0,0,r*.115,3,'#62503e',r*.08);
  crown(0,0,3.8,r,r*.85,r*.94,color);
  crown(-r*.55,.34,3.43,r*.75,r*.72,r*.68,color);
  crown(r*.52,-.18,3.65,r*.73,r*.83,r*.87,color)
 },true)
}
function wall(id,label,x,y,w,d,h){
 piece(id,label,x,y,w,d,'#a49178',()=>{
  slab(0,0,h/2,w,d,h,'#ae9d85');slab(0,0,h+.06,w+.13,d+.13,.17,'#554e47')
 })
}
function makeHall(wet){
 const timber=wet?'#52433e':'#795638';
 wall('north','北墙',0,9,14,.24,3.45);
 wall('w1','西墙',-7,0,.25,18,3.1);wall('e1','东墙',7,0,.25,18,3.1);
 wall('sw','',-4.25,-9,5.5,.22,3.05);wall('se','',4.25,-9,5.5,.22,3.05);
 piece('door','南门 · 门槛',0,-9,3,.22,'#735641',()=>{
  slab(0,0,.05,3,.32,.10,'#9b7856');slab(0,0,2.95,3.35,.32,.28,timber);
  for(const k of [-1,1]){slab(1.53*k,0,1.45,.18,.28,2.9,timber);
   const g=new T.Group();g.position.copy(xyz(1.47*k,0,0));part.group.add(g);
   box(g,timber,-k*.72,1.42,0,1.44,2.78,.09);box(g,'#c0a673',-k*1.24,1.08,.06,.08,.12,.04);
   building.doors.push([g,k]);}
 });
 for(const k of [-1,1])for(const i of [-1,0,1]){
  const x=k*5.9,y=i*6.7;
  piece('col'+k+i,'',x,y,.35,.35,timber,()=>{stem(0,0,0,.17,3.1,timber);stem(0,0,0,.24,.16,'#8d8478')})
 }
 for(const k of [-1,1]){
  simple('beam'+k,'',k*5.9,0,.26,17.5,.29,timber,3.02);
  simple('roof'+k,'',k*6.35,0,1.65,18.8,.15,'#696257',3.29)
 }
 if(!wet){
  tree('tree','梧桐',2.9,2.1,'#aa994f',2.03);
  piece('rack','东廊器架',6.55,.45,.45,2.4,'#947658',()=>{
   slab(0,0,.52,.27,2.3,.12,timber);
   for(let i=-2;i<=2;i++)stem(0,i*.36,0,.035,1.7+Math.cos(i)*.15,'#765b40')
  })
 }else{
  piece('doorway','内室门缝',-5.18,3.6,.12,2.3,'#50423b',()=>{
   slab(0,-.60,1.14,.12,1.12,2.28,timber);slab(0,.60,1.14,.12,1.12,2.28,timber)
  });
 }
 piece('bench','西廊长凳',-5.65,-1,.59,2.36,'#ae895e',()=>{
  slab(0,0,.44,.59,2.36,.11,timber);for(const y of [-.86,.86])slab(0,y,.21,.36,.21,.42,timber)
 });
 piece('window','东侧高窗',6.82,2,.11,3.8,'#d4ba87',()=>{
  slab(0,0,1.96,.08,3.8,1.08,'#dec89d');
  for(let i=-3;i<=3;i++)slab(-.06,i*.52,1.96,.08,.045,1.11,timber)
 });
 piece('altar','北供桌',0,7.82,3.9,.88,'#98714e',()=>{
  slab(0,0,.98,3.9,.88,.16,timber);
  for(const x of [-1.67,1.67])for(const y of [-.31,.31])slab(x,y,.46,.11,.11,.92,timber);
  if(wet)return;
  stem(-.16,-.16,1.06,.14,.21,'#816b4e',.21);stem(-.16,-.16,1.27,.18,.014,'#a49c8a');
  for(const x of [-.19,-.14])stem(x,-.16,1.285,.008,.27,'#805233',.007);
  slab(.48,-.02,1.35,.82,.065,.55,'#503c2e');
  picture(.48,-.059,1.35,.75,.48,'photo');
  slab(-.64,-.37,1.12,.15,.15,.10,'#946b3e');stem(-.64,-.37,1.17,.025,.07,'#f0b557',0);
 });
 if(!wet)piece('portrait','遗像',0,8.71,.78,.1,'#8e7a60',()=>{
  slab(0,0,2.23,.78,.10,1.03,timber);picture(0,-.057,2.23,.69,.93,'portrait')
 });
 piece('seam','木板缝',0,3,.85,.032,wet?'#673e35':'#c8ac76',()=>{
  slab(0,0,.011,.85,.032,.012,wet?'#603e35':'#d6b980')
 });
}
function picture(x,y,z,w,h,id){
 const m=mesh(new T.PlaneGeometry(w,h),'#e2d6be',part.group);
 m.position.copy(xyz(x,y,z));if(photoMaps[id])m.material.map=photoMaps[id];
}
function makeMaple(){
 simple('trail','枫叶山径',0,0,3.4,34,.018,'#b58762');
 for(let j=0;j<8;j++)for(const k of [-1,1]){
  const i=j*2+(k===1?1:0),x=k*(3.15+.65*Math.cos(i*2)),y=-13+j*3.85+.6*k;
  tree('maple'+i,j===4&&k===1?'坡上红枫':'',x,y,['#a9563c','#bb6c3d','#9b4632'][i%3],1.55+.17*(i%4));
 }
 for(let j=0;j<6;j++)piece('rock'+j,j===3?'坡石':'',-2.2-(j%2)*.5,-9+j*3.6,1.3,.9,'#81776a',()=>crown(0,0,.18,.65,.48,.42,'#81776a'),true)
}
function makeGold(){
 simple('lane','桂花路',0,0,5.8,32,.015,'#cfa657');
 wall('wall','东侧粉墙',4,0,.32,32,3.1);
 piece('moon','北月洞门',0,15,7.9,.35,'#c7b99c',()=>{
  const sh=new T.Shape();sh.moveTo(-4,0);sh.lineTo(4,0);sh.lineTo(4,4);sh.lineTo(-4,4);sh.closePath();
  const hole=new T.Path();hole.absarc(0,1.68,1.62,0,2*Math.PI,true);sh.holes.push(hole);
  mesh(new T.ExtrudeGeometry(sh,{depth:.32,bevelEnabled:false,curveSegments:18}),'#b7a991',part.group);
  slab(0,0,4.1,8.3,.60,.23,'#625d50')
 });
 for(let i=0;i<11;i++)tree('gold'+i,i===6?'西侧桂树林':'',-3.1-i%2*1.8,-14+i*2.85,'#b69942',1.45+(i%3)*.22)
}
function makeWheat(){
 simple('ridge','田埂',0,0,1.9,44,.02,'#b89c74');
 for(const k of [-1,1])for(let j=0;j<4;j++){
  const color=['#c7a358','#c0a25c','#cbb16c','#bf9953'][j];
  piece('field'+k+j,j===2?(k<0?'西麦田':'东麦田'):'',k*8.4,-16.5+j*11,14.9,11,color,()=>{
   slab(0,0,.38,14.9,11,.76,color);
   // 每块麦田合并成一张网格，近景仍能区分麦茎和穗头。
   const vertices=[],colors=[];
   const tri=(a,b,c,color)=>{const tint=new T.Color(color);for(const [x,y,z] of [a,b,c]){vertices.push(x,z,-y);colors.push(tint.r,tint.g,tint.b)}};
   for(let i=0;i<920;i++){
    const row=i%92,col=Math.floor(i/92);
    const y=-5.48+row*.119+.028*Math.cos(i*2.81);
    const x=-k*(7.44-col*.14+.14*Math.sin(i*3.72));
    const height=1.05+.14*Math.sin(i*1.37),lean=.075+.04*Math.cos(i*1.1),top=[x+lean,y,height],tone=i%3?'#c39b4c':'#dec077';
    tri([x-.011,y,.54],[x+.011,y,.54],top,'#a5884a');
    const left=[x+lean-.026,y,height+.05],right=[x+lean+.026,y,height+.05],tip=[x+lean+.038,y+.01,height+.137];
    tri(top,left,right,tone);tri(left,right,tip,tone);
    tri([x+lean,y-.012,height],[x+lean,y+.012,height+.075],tip,'#d3b467')
   }
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.computeVertexNormals();
   const stalks=mesh(geom,'#ffffff',part.group);stalks.material.vertexColors=true;
  })
 }
 piece('mountains','青灰远山',0,43,68,6,'#7f8b81',()=>{
  for(let i=-3;i<=3;i++)crown(i*10,0,1.1,12,4.3,3.7+Math.cos(i*2),'#85918a')
 })
}
function getSet(stage){
 if(stageCache.has(stage))return stageCache.get(stage);
 building={root:new T.Group(),parts:[],doors:[]};const info=stageInfo[stage];group.add(building.root);
 if(stage!=='edit'){
  box(building.root,info.floor,0,-.12,0,info.width*1.5,.24,info.depth*1.65);
  if(stage==='today'||stage==='rain')makeHall(stage==='rain');
  if(stage==='maple')makeMaple();if(stage==='gold')makeGold();if(stage==='wheat')makeWheat();
 }
 stageCache.set(stage,building);return building
}
function posOf(p){return s.props[p.id]||{x:p.x,y:p.y}}
function planSet(g){
 const info=stageInfo[s.stage],set=getSet(s.stage);
 function rect(x,y,w,d,color){g.fillStyle=color;g.fillRect(ox+(x-w/2)*unit,oy-(y+d/2)*unit,w*unit,d*unit)}
 rect(0,0,info.width*1.5,info.depth*1.65,info.floor);
 for(const p of set.parts){
  const q=posOf(p);
  if(p.curve)ellipse(g,...xy(q),p.w*unit/2,p.d*unit/2,p.color);
  else rect(q.x,q.y,p.w,p.d,p.color)
 }
 g.fillStyle='rgba(13,22,23,.49)';g.fillRect(0,0,D,H);
 if(s.showLabels!==false)for(const p of set.parts){
  if(!p.label)continue;const [x,y]=xy(posOf(p));if(x<0||x>D-25||y<17||y>H-9)continue;
  g.font='13px Microsoft YaHei';const width=g.measureText(p.label).width;
  g.fillStyle='#27312be0';g.fillRect(x+4,y-16,width+8,19);txt(g,p.label,x+8,y-2,'#fff3d8',13)
 }
}
function updateSet(){
 const set=getSet(s.stage);for(const [id,obj] of stageCache)obj.root.visible=id===s.stage;
 scene.background.set(stageInfo[s.stage].sky);scene.fog.color.copy(scene.background);
 sun.color.set(s.stage==='rain'?'#adbed5':'#ffe3b5');
 for(const p of set.parts){const q=posOf(p);p.group.position.copy(xyz(q.x,q.y,0))}
 for(const [door,k] of set.doors)door.rotation.y=k*(s.door??86)*rad;
 extras.visible=!!s.crowd;
 if(extras.visible)extras.position.copy(xyz(0,s.crowd==='entry'?-10.1:-4.5,0));
}


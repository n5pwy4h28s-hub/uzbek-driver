function addJS(u,cb){var s=document.createElement('script');s.src=u;s.onload=cb;document.head.appendChild(s);}
var cdn=['https:/','cdn.jsdelivr.net','npm','three@0.128.0'].join('/');
addJS(cdn+'/build/three.min.js',function(){addJS(cdn+'/examples/js/loaders/GLTFLoader.js',start);});

function start(){
  var CARS=[
    {name:'Gentra',path:'models/gentra/scene.gltf',rot:Math.PI},
    {name:'Cobalt',path:'models/cobalt/scene.gltf',rot:Math.PI},
    {name:'Nexia 2',path:'models/nexia 2/scene.gltf',rot:Math.PI}
  ],idx=0;

  var scene=new THREE.Scene();scene.background=new THREE.Color(0x9bd4f5);scene.fog=new THREE.FogExp2(0x9bd4f5,.0022);
  var camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,1000);
  var renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));document.body.appendChild(renderer.domElement);

  var sun=new THREE.DirectionalLight(0xfff6e5,1.4);sun.position.set(80,140,60);scene.add(sun,new THREE.HemisphereLight(0xffffff,0x4a5568,.95));
  var grass=new THREE.Mesh(new THREE.PlaneGeometry(1200,1200),new THREE.MeshStandardMaterial({color:0x3b6e3c}));grass.rotation.x=-Math.PI/2;scene.add(grass);

  var obs=[];
  function box(w,h,d,x,y,z,col,solid){
    var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:col}));
    m.position.set(x,y,z);scene.add(m);if(solid)obs.push(new THREE.Box3().setFromObject(m));
  }
  function road(w,l,x,z){
    var r=new THREE.Mesh(new THREE.PlaneGeometry(w,l),new THREE.MeshStandardMaterial({color:0x22252a}));r.rotation.x=-Math.PI/2;r.position.set(x,.03,z);scene.add(r);
    var isZ=l>w,cnt=Math.floor((isZ?l:w)/14),lm=new THREE.MeshBasicMaterial({color:0xf1c40f});
    for(var i=-cnt/2;cnt/2>i;i++){var ln=new THREE.Mesh(new THREE.PlaneGeometry(isZ?.3:6,isZ?6:.3),lm);ln.rotation.x=-Math.PI/2;ln.position.set(x+(isZ?0:i*14),.05,z+(isZ?i*14:0));scene.add(ln);}
  }
  road(20,900,0,0);road(900,20,0,0);road(18,900,140,0);road(18,900,-140,0);road(900,18,0,-140);road(900,18,0,140);

  var ring=new THREE.Mesh(new THREE.RingGeometry(18,32,48),new THREE.MeshStandardMaterial({color:0x22252a,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.04;scene.add(ring);
  var sq=new THREE.Mesh(new THREE.CylinderGeometry(17,17,.5,32),new THREE.MeshStandardMaterial({color:0x2e7d32}));sq.position.y=.25;scene.add(sq);
  box(3,12,3,0,6,0,0xd4ac0d,true);

  box(16,12,16,-55,6,-55,0xbdc3c7,true);
  var t1=new THREE.Mesh(new THREE.CylinderGeometry(4,8,75,16),new THREE.MeshStandardMaterial({color:0xecf0f1}));t1.position.set(-55,48,-55);scene.add(t1);
  var t2=new THREE.Mesh(new THREE.CylinderGeometry(11,9,10,20),new THREE.MeshStandardMaterial({color:0x2980b9}));t2.position.set(-55,88,-55);scene.add(t2);
  var t3=new THREE.Mesh(new THREE.CylinderGeometry(.4,2.5,55,12),new THREE.MeshStandardMaterial({color:0xe74c3c}));t3.position.set(-55,120,-55);scene.add(t3);

  box(28,85,28,55,42.5,-55,0x2c3e50,true);box(24,110,24,95,55,-55,0x1f618d,true);box(36,12,36,-60,6,60,0xd5dbdb,true);
  var dome=new THREE.Mesh(new THREE.SphereGeometry(17,24,16,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x1abc9c}));dome.position.set(-60,12,60);scene.add(dome);

  var car=new THREE.Group(),holder=new THREE.Group(),stub=new THREE.Group();car.position.set(0,0,42);
  var bM=new THREE.Mesh(new THREE.BoxGeometry(1.85,.65,4.4),new THREE.MeshStandardMaterial({color:0xffffff}));bM.position.y=.65;
  var cM=new THREE.Mesh(new THREE.BoxGeometry(1.5,.55,2.2),new THREE.MeshStandardMaterial({color:0x111111}));cM.position.set(0,1.2,-.15);
  stub.add(bM,cM);holder.add(stub);
  var colBox=new THREE.Mesh(new THREE.BoxGeometry(1.85,1.2,4.4));colBox.position.y=.8;colBox.visible=false;
  car.add(holder,colBox);scene.add(car);

  var loader=new THREE.GLTFLoader(),carBtn=document.getElementById('carBtn'),curModel=null;
  function loadCar(i){
    var item=CARS[i];carBtn.textContent='⏳ '+item.name+'...';
    loader.load(encodeURI(item.path),function(g){
      while(holder.children.length)holder.remove(holder.children[0]);
      var m=g.scene,b=new THREE.Box3().setFromObject(m),s=b.getSize(new THREE.Vector3());
      m.scale.setScalar(4.4/Math.max(s.x,s.z));m.rotation.y=item.rot;
      var sb=new THREE.Box3().setFromObject(m),c=sb.getCenter(new THREE.Vector3());
      m.position.set(-c.x,-sb.min.y,-c.z);curModel=m;holder.add(m);carBtn.textContent='🚗 '+item.name;
    },undefined,function(){carBtn.textContent='🚗 Тест ('+item.name+')';});
  }
  loadCar(0);

  carBtn.onclick=function(){idx=(idx+1)%CARS.length;loadCar(idx);};
  document.getElementById('rotBtn').onclick=function(){
    CARS[idx].rot+=Math.PI/2;
    if(curModel){curModel.rotation.y=CARS[idx].rot;var sb=new THREE.Box3().setFromObject(curModel),c=sb.getCenter(new THREE.Vector3());curModel.position.x-=c.x;curModel.position.z-=c.z;curModel.position.y-=sb.min.y;}
  };

  var steer=0,stId=null,gas=false,brk=false,hb=false,gear=1,vel=0,drift=0,cam=0,orbit=0,wheel=document.getElementById('wheel');
  function calcW(t){var r=wheel.getBoundingClientRect();var d=(Math.atan2(t.clientY-(r.top+r.height/2),t.clientX-(r.left+r.width/2))*180/Math.PI)+90;if(d>180)d-=360;d=Math.max(-135,Math.min(135,d));steer=-d/135;wheel.style.transform='rotate('+d+'deg)';}
  wheel.ontouchstart=function(e){e.preventDefault();stId=e.changedTouches[0].identifier;calcW(e.changedTouches[0]);};
  wheel.ontouchmove=function(e){e.preventDefault();for(var i=0;e.changedTouches.length>i;i++)if(e.changedTouches[i].identifier===stId)calcW(e.changedTouches[i]);};
  wheel.ontouchend=function(e){for(var i=0;e.changedTouches.length>i;i++)if(e.changedTouches[i].identifier===stId)stId=null;};

  function bind(id,fn){var el=document.getElementById(id);el.ontouchstart=function(e){e.preventDefault();fn(true);};el.ontouchend=function(e){e.preventDefault();fn(false);};el.onmousedown=function(){fn(true);};el.onmouseup=function(){fn(false);};}
  bind('gas',function(v){gas=v;});bind('brk',function(v){brk=v;});bind('hb',function(v){hb=v;});

  var gD=document.getElementById('gD'),gR=document.getElementById('gR');
  gD.onclick=function(){gear=1;gD.className='gear gd';gR.className='gear';};
  gR.onclick=function(){gear=-1;gR.className='gear gr';gD.className='gear';};
  document.getElementById('camBtn').onclick=function(){cam=(cam+1)%3;orbit=0;};

  var lx=null;
  renderer.domElement.ontouchmove=function(e){if(e.touches.length===1&&cam===0){if(lx!==null)orbit-=(e.touches[0].clientX-lx)*.008;lx=e.touches[0].clientX;}};
  renderer.domElement.ontouchend=function(){lx=null;};

  function loop(){
    requestAnimationFrame(loop);
    if(stId===null&&Math.abs(steer)>.01){steer*=.88;wheel.style.transform='rotate('+(-steer*135)+'deg)';}
    if(gas)vel+=.013*gear;if(brk)vel*=.84;if(hb)vel*=.94;
    vel=Math.max(-.38,Math.min(.72,vel*.986));
    var px=car.position.x,pz=car.position.z;
    if(Math.abs(vel)>.001){
      car.rotation.y+=(vel/2.7)*Math.tan(steer*(hb?.82:.52));
      drift+=((hb?steer*.38:0)-drift)*.1;holder.rotation.y=drift;
      car.position.x-=Math.sin(car.rotation.y)*vel;car.position.z-=Math.cos(car.rotation.y)*vel;
    }
    var cb=new THREE.Box3().setFromObject(colBox);
    for(var k=0;obs.length>k;k++){if(cb.intersectsBox(obs[k])){car.position.x=px;car.position.z=pz;vel=-vel*.4;break;}}
    document.getElementById('spd').textContent=Math.round(Math.abs(vel)*180);
    if(cam===0){var off=new THREE.Vector3(Math.sin(orbit)*8,3.6,Math.cos(orbit)*8).applyAxisAngle(new THREE.Vector3(0,1,0),car.rotation.y);camera.position.lerp(car.position.clone().add(off),.15);camera.lookAt(car.position.x,car.position.y+1.2,car.position.z);}
    else if(cam===1){camera.position.copy(new THREE.Vector3(0,1.45,-.3).applyMatrix4(car.matrixWorld));camera.lookAt(new THREE.Vector3(0,1.3,-10).applyMatrix4(car.matrixWorld));}
    else{camera.position.set(car.position.x,18,car.position.z+4);camera.lookAt(car.position);}
    renderer.render(scene,camera);
  }
  window.onresize=function(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);};
  loop();
}

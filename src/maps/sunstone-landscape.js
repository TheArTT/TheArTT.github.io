import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function randomFrom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function sunstoneLandscape(group, palms, materials) {
  const rand = randomFrom(274);
  rockyHorizon(group, materials);
  const trunks = [], fronds = [], distantTrunks = [], distantFronds = [], dryGrass = [];
  for (let i=0;i<22;i++) {
    const angle=(i+rand()*.65)*2*Math.PI/22;
    const dx=Math.cos(angle), dz=Math.sin(angle);
    const edge=Math.min(68/Math.abs(dx),59/Math.abs(dz))+4+rand()*12;
    palms.push({ point:[dx*edge,-.06,dz*edge], height:4.7+rand()*3, distant:true });
  }

  function trunk(x,y,z,height,bend,angle,distant) {
    const radial=distant?6:8, rings=distant?9:25;
    const geo=new THREE.CylinderGeometry(.105,.22,height,radial,rings);
    const p=geo.attributes.position, color=[];
    for(let i=0;i<p.count;i++){
      const t=THREE.MathUtils.clamp((p.getY(i)+height/2)/height,0,1);
      const rib=Math.round(t*rings)%2===0 ? 1.07 : .93;
      p.setXYZ(i,x+p.getX(i)*rib+bend*t*t*Math.cos(angle),y+t*height,z+p.getZ(i)*rib+bend*t*t*Math.sin(angle));
      const shade=.63+.14*rand()+.17*(rib>1);
      color.push(shade,shade*.86,shade*.66);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    geo.computeVertexNormals();
    (distant ? distantTrunks : trunks).push(geo);
  }

  function blade(origin,angle,length,lift,drop,color,leaflets) {
    const pos=[], tint=[];
    const c=new THREE.Color(color);
    const vec=(t,side,fall=0)=>[
      origin[0]+Math.cos(angle)*length*t-Math.sin(angle)*side,
      origin[1]+Math.sin(t*Math.PI*.99)*lift-drop*t*t+fall,
      origin[2]+Math.sin(angle)*length*t+Math.cos(angle)*side,
    ];
    const triangle=(a,b,c0,shade) => {
      pos.push(...a,...b,...c0);
      for(let j=0;j<3;j++) tint.push(c.r*shade,c.g*shade,c.b*shade);
    };
    for(let i=0;i<leaflets;i++){
      const t=.06+i*.93/leaflets,next=t+.93/leaflets;
      const a=vec(t,0),b=vec(next,0), midrib=.025*(1-t)+.003;
      triangle(a,vec(t,midrib),b,1.19);
      triangle(a,b,vec(t,-midrib),1.12);
      for(const side of [-1,1]){
        const spread=Math.pow(Math.sin(Math.PI*t),.75)*length*.18*side;
        triangle(a,vec(Math.min(1,next+.055),spread,-Math.abs(spread)*.27),
          vec(t+.045,midrib*side),.76+rand()*.38);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(tint,3));
    geo.computeVertexNormals();
    return geo;
  }

  const extraFronds=[];
  for(const {point:[x,y,z],height,distant} of palms) {
    const phase=rand()*Math.PI*2, bend=(distant?.65:.19)*(.65+.35*rand());
    trunk(x,y,z,height,bend,phase,distant);
    const crown=[x+Math.cos(phase)*bend,y+height,z+Math.sin(phase)*bend];
    for(let i=0;i<(distant?9:15);i++){
      const angle=phase+i*2.39996, upper=i%3===0;
      const geo=blade(crown,angle,(upper?1.5:2.55)*(height/5.2)*(.89+rand()*.22),
        upper?1.02:.43,upper?.1:.82+rand()*.41,
        upper?'#748553':i%4===0?'#69734b':'#536a3f',distant?7:13);
      (distant ? distantFronds : i >= 9 ? extraFronds : fronds).push(geo);
    }
  }

  function batch(name, parts, color, side = THREE.FrontSide, shadows = true) {
    const mat=new THREE.MeshStandardMaterial({ color, vertexColors:true, roughness:.94, side });
    const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
    mesh.name=name;
    mesh.castShadow=shadows;
    mesh.receiveShadow=true;
    group.add(mesh);
    for(const geo of parts) geo.dispose();
    return mesh;
  }

  batch('sunstone-palm-trunks',trunks,'#a08a6d');
  batch('sunstone-palm-fronds',fronds,'#ebeedc',THREE.DoubleSide);
  batch('sunstone-distant-trunks',distantTrunks,'#a08a6d',THREE.FrontSide,false);
  batch('sunstone-distant-fronds',distantFronds,'#ebeedc',THREE.DoubleSide,false);
  const dense=batch('sunstone-palm-fronds-extra',extraFronds,'#e6ead1',THREE.DoubleSide);
  for(const sign of [-1,1]) for(let i=0;i<40;i++){
    const x=sign*(-61+rand()*118),z=sign*(53+rand()*1.75);
    for(let j=0;j<4;j++) dryGrass.push(blade([x,.014,z],rand()*Math.PI*2,.12+rand()*.16,.17+rand()*.12,.058,
      j%2?'#8f8752':'#b2a778',3));
  }
  const verge=batch('sunstone-dry-grass',dryGrass,'#ddd1a7',THREE.DoubleSide,false);

  return level => {
    dense.visible=level==='high';
    verge.visible=level!=='low';
  };
}

export function sunstoneSky(group, environment) {
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{
      zenith:{value:new THREE.Color(environment.top)},
      horizon:{value:new THREE.Color(environment.mid)},
      ground:{value:new THREE.Color(environment.bot)},
    },
    vertexShader:`
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 ground;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(direction);
        float h=max(0.0,d.y);
        vec3 sky=mix(horizon,zenith,smoothstep(0.0,.95,pow(h,.51)));
        sky=mix(sky,ground,1.0-smoothstep(-.17,.075,d.y));
        vec2 p=d.xz/(h+.28)*vec2(3.1,5.2);
        float cloud=noise(p)*.64+noise(2.07*p)*.25+noise(4.21*p)*.11;
        sky=mix(sky,vec3(.88,.9,.91),smoothstep(.65,.85,cloud)*smoothstep(.10,.51,h)*.39);
        float sun=max(0.0,dot(d,normalize(vec3(28.,44.,22.))));
        sky+=vec3(.24,.18,.11)*pow(sun,36.)+vec3(1.,.88,.7)*smoothstep(.99965,.99987,sun);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(226,32,18),material);
  mesh.name='sunstone-clear-sky';
  mesh.renderOrder=20;
  group.add(mesh);
}

export function sunstoneWear(group) {
  const rand=randomFrom(347);
  const sand=group.getObjectByName('map-sand');
  const grounds=[sand,group.getObjectByName('map-tile')];
  for(const mesh of grounds) {
    mesh.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 desertGround;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ndesertGround = position.xz;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec2 desertGround;
        float soilHash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453); }
        float soilNoise(vec2 p) {
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.0-2.0*f);
          return mix(mix(soilHash(i),soilHash(i+vec2(1.,0.)),f.x),
                     mix(soilHash(i+vec2(0.,1.)),soilHash(i+1.),f.x),f.y);
        }`).replace('#include <color_fragment>',`#include <color_fragment>
        float weather=soilNoise(desertGround*.075)*.7+soilNoise(desertGround*.39)*.3;
        diffuseColor.rgb *= mix(vec3(.79,.74,.68),vec3(1.11,1.08,1.02),weather);`);
    };
  }

  const canvas=document.createElement('canvas');
  canvas.width=1024;
  canvas.height=256;
  const ctx=canvas.getContext('2d');
  for(const y of [63,193]){
    ctx.beginPath();
    for(let x=0;x<=1024;x+=8){
      ctx.lineTo(x,y+Math.sin(x*.014)*3+Math.sin(x*.047)*2);
    }
    ctx.lineWidth=7;
    ctx.strokeStyle='#4b382026';
    ctx.stroke();
  }
  for(let i=0;i<39;i++){
    const x=65+i*23+rand()*6, y=105+(i%2)*37+rand()*9;
    ctx.beginPath();
    ctx.ellipse(x,y,5+rand()*2,3+rand()*2,rand()*.6,0,2*Math.PI);
    ctx.fillStyle=i%2?'#51391733':'#63492b3a';
    ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshStandardMaterial({ map, transparent:true, depthWrite:false, roughness:1,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2 });
  for(const sign of [-1,1]){
    const plane=new THREE.PlaneGeometry(30,4.2).rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(plane,material);
    mesh.position.set(-24*sign,.011,18.3*sign);
    mesh.rotation.y=sign===1?0:Math.PI;
    mesh.receiveShadow=true;
    mesh.name='sunstone-road-tracks';
    group.add(mesh);
  }
}


function rockyHorizon(group, materials) {
  const rand = randomFrom(851);
  const ridges = [];
  for (let i = 0; i < 11; i++) {
    const angle = (i + rand() * .35) * Math.PI * 2 / 11;
    const distance = 122 + rand() * 24;
    const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
    const width = 25 + rand() * 24, depth = 22 + rand() * 14, height = 11 + rand() * 12;
    const geometry = new THREE.PlaneGeometry(2, 2, 19, 16).rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position, uv = geometry.attributes.uv, colors = [];
    for (let j = 0; j < pos.count; j++) {
      const u = pos.getX(j), v = pos.getZ(j);
      const taper = Math.max(0, 1 - u*u - v*v);
      const ridge = 1 - Math.abs(v + Math.sin(u*4+i)*.13)*.84;
      const crags = Math.sin(u*10+v*5+i)*.11 + Math.sin(u*21-v*17)*.055 + rand()*.07;
      const elevation = Math.pow(taper,.69) * height * (ridge+crags);
      pos.setXYZ(j,x+u*width,elevation-1,z+v*depth);
      uv.setXY(j,(x+u*width)/6,(z+v*depth)/6);
      const bands = .75 + Math.sin(elevation*3+u*2)*.07 + rand()*.10;
      colors.push(bands,bands*.93,bands*.86);
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    ridges.push(geometry);
  }
  const material=new THREE.MeshStandardMaterial({ ...materials.material('sandstone'), vertexColors:true });
  materials.bind(material,'sandstone');
  const hills=new THREE.Mesh(mergeGeometries(ridges),material);
  hills.name='sunstone-rocky-horizon';
  group.add(hills);
  for (const geometry of ridges) geometry.dispose();
}

export function sunstoneWater(group) {
  const water=group.getObjectByName('map-water');
  water.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 wellPoint;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwellPoint = position.xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 wellPoint;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float ring=length(wellPoint-vec2(-.04,.08));
        vec2 ripples=vec2(sin(wellPoint.x*24.+wellPoint.y*15.),cos(wellPoint.y*34.-wellPoint.x*9.));
        normal=normalize(normal+vec3(ripples*.065+sin(ring*32.)*.045,0.));`)
      .replace('#include <opaque_fragment>',`
        float fresnel=pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),4.0);
        float edge=smoothstep(.72,1.0,max(abs(wellPoint.x),abs(wellPoint.y)));
        outgoingLight=mix(outgoingLight*.71,vec3(.39,.55,.63),fresnel*.63)*(1.0-edge*.31);
        #include <opaque_fragment>`);
  };
}

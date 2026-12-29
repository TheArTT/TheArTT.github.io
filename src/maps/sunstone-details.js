import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function sunstoneDetails(group, materials) {
  const batches = new Map(), extras = [];
  let seed = 193;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const palette = {
    basket: '#9e8051', brass: '#98734a', iron: '#494340',
    fig: '#778451', citrus: '#cd863e', pomegranate: '#995745', clay: '#af7457',
    rubble: '#c4aa85',
  };

  function add(name, geometry, rot, extra = false, shadows = true) {
    if (rot === 2) geometry.rotateY(Math.PI);
    const key = [name, extra, shadows].join('/');
    if (!batches.has(key)) batches.set(key, { name, extra, shadows, geometry: [] });
    batches.get(key).geometry.push(geometry);
  }

  function box(name, rot, x, y, z, w, h, d, extra, shadows) {
    add(name, new THREE.BoxGeometry(w, h, d).translate(x, y, z), rot, extra, shadows);
  }

  function rod(name, rot, from, to, radius, endRadius = radius, sides = 8, extra = false) {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(endRadius, radius, direction.length(), sides);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    add(name, geometry.translate(...start.lerp(end, .5)), rot, extra);
  }

  function vessel(name, rot, x, y, z, radius, height, shape) {
    const profile = shape.map(([r, h]) => new THREE.Vector2(r * radius, h * height));
    const geometry = new THREE.LatheGeometry(profile, 14);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * radius * 9, uv.getY(i) * height * 2);
    add(name, geometry.translate(x, y, z), rot);
  }

  const jarShape = [[0,0],[.62,0],[.78,.09],[1,.35],[.98,.61],[.78,.76],[.53,.85],
    [.53,.95],[.61,.96],[.61,1],[.48,1],[.46,.92],[.49,.78],[.72,.59],[.74,.34],[0,.12]];
  function jar(rot, x, y, z, radius, height) {
    vessel('terracotta', rot, x, y, z, radius, height, jarShape);
    for (const fraction of [.48, .55]) {
      const ring = new THREE.TorusGeometry(radius * .98, .011, 3, 14).rotateX(-Math.PI / 2);
      add('clay', ring.translate(x, y + height * fraction, z), rot, true, false);
    }
  }

  function crate(rot, min, max) {
    const [x,y,z] = min, [x1,y1,z1] = max;
    const w=x1-x, h=y1-y, d=z1-z, cx=(x+x1)/2, cy=(y+y1)/2, cz=(z+z1)/2;
    const edge = Math.min(.13, w * .12, h * .12, d * .12);
    for (const zFace of [z, z1]) {
      for (const xEdge of [x+edge/2, x1-edge/2]) box('wood',rot,xEdge,cy,zFace,edge,h,.03);
      for (const yEdge of [y+edge/2, y1-edge/2]) box('wood',rot,cx,yEdge,zFace,w,edge,.03);
      const brace = new THREE.BoxGeometry(Math.hypot(w-edge,h-edge), edge * .8, .027)
        .rotateZ(Math.atan2(h-edge,w-edge)).translate(cx,cy,zFace);
      add('wood',brace,rot);
      for (const xEdge of [x+edge/2, x1-edge/2]) for (const yEdge of [y+edge/2,y1-edge/2]) {
        box('iron',rot,xEdge,yEdge,zFace + (zFace === z ? -.018 : .018),.027,.023,.009,true,false);
      }
    }
    for (const xFace of [x,x1]) for (const yEdge of [y+edge/2,y1-edge/2]) {
      box('wood',rot,xFace,yEdge,cz,.03,edge,d);
    }
  }

  function cloth(name, rot, min, max, hanging = false) {
    const [x,y,z] = min, [x1,y1,z1] = max;
    const geometry = new THREE.PlaneGeometry(1,1,14,hanging ? 6 : 5);
    const position = geometry.attributes.position, uv = geometry.attributes.uv;
    const acrossZ = hanging && x1-x < z1-z;
    for (let i=0;i<position.count;i++) {
      const u=uv.getX(i), v=uv.getY(i);
      if (hanging) {
        const fold = Math.sin(u * Math.PI * 6) * (.009 + (1-v)*.025);
        const drop = Math.sin(u * Math.PI) * .025 * (1-v);
        if (acrossZ) position.setXYZ(i,(x+x1)/2+fold,y+(y1-y)*v-drop,z1-(z1-z)*u);
        else position.setXYZ(i,x+(x1-x)*u,y+(y1-y)*v-drop,(z+z1)/2+fold);
      } else {
        const width = x1-x, depth = z1-z;
        const sag = Math.sin(v*Math.PI) * (.085 + .07 * Math.sin(u*Math.PI));
        const ripple = .028 * Math.cos(u*Math.PI*10) * Math.pow(Math.abs(2*v-1),3);
        position.setXYZ(i,x+width*u,y1-sag+ripple,z1-depth*v);
      }
      uv.setXY(i,u * Math.max(1,Math.round((acrossZ ? z1-z : x1-x)/.55)),v * Math.max(1,(hanging ? y1-y : z1-z)*1.5));
    }
    geometry.computeVertexNormals();
    add(name,geometry,rot);
    if (!hanging) {
      for (const border of [z,z1]) rod('wood',rot,[x,y-.025,border],[x1,y-.025,border],.019);
    }
  }

  function pennants(rot, axis, t, a, b, y, colors) {
    const pos = (s,h,off=0) => axis === 'x' ? [s,h,t+off] : [t+off,h,s];
    const height = s => y-.25*Math.sin(Math.PI*(s-a)/(b-a));
    for(let i=0;i<9;i++){
      const left = a+(b-a)*i/9, right=a+(b-a)*(i+1)/9;
      rod('rope',rot,pos(left,height(left)),pos(right,height(right)),.012,.012,5);
    }
    for(let s=a+.4,i=0;s<b-.3;s+=.75,i++){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute([
        ...pos(s,height(s)),...pos(s+.32,height(s+.32)),...pos(s+.18,height(s)-.36,.055),
      ],3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,.5,0],2));
      geometry.setIndex([0,1,2]);
      geometry.computeVertexNormals();
      add(colors[i%colors.length],geometry,rot);
    }
  }

  function goods(rot,x,z) {
    vessel('basket',rot,x-.52,.95,z,.32,.16,
      [[0,0],[.75,0],[1,.91],[1,.99],[.92,1],[.86,.87],[.65,.18],[0,.18]]);
    for (let j=0;j<4;j++) {
      const ring = new THREE.TorusGeometry(.24+j*.023,.012,3,14).rotateX(Math.PI/2);
      add('rope',ring.translate(x-.52,.98+j*.038,z),rot,false,false);
    }
    for (let i=0;i<13;i++) {
      const angle=i*2.4, r=i<8?.23:.1;
      const fruit = new THREE.SphereGeometry(.055+random()*.026,6,4)
        .translate(x-.52+Math.cos(angle)*r,1.08+(i>=8?.065:0),z+Math.sin(angle)*r);
      add(i%5===0?'pomegranate':'citrus',fruit,rot,false,false);
    }
    jar(rot,x+.54,.95,z-.12,.17,.34);
    cloth('cloth',rot,[x-.02,.952,z-.28],[x+.34,.98,z+.27]);
    for (let i=0;i<7;i++) {
      const fruit = new THREE.SphereGeometry(.052,6,4).scale(1,.82,1.32)
        .translate(x+.06+.23*random(),1.019,z-.23+.46*random());
      add('fig',fruit,rot,false,false);
    }
  }

  function lantern(rot,x,y,z, anchorY = y+.56) {
    rod('iron',rot,[x,y+.19,z],[x,anchorY,z],.016);
    rod('lamp',rot,[x,y-.11,z],[x,y+.1,z],.079,.066,6);
    rod('brass',rot,[x,y+.09,z],[x,y+.19,z],.13,.038,6);
    rod('brass',rot,[x,y-.155,z],[x,y-.105,z],.092,.133,6);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3, dx=Math.cos(a)*.098, dz=Math.sin(a)*.098;
      rod('brass',rot,[x+dx,y-.115,z+dz],[x+dx*.92,y+.1,z+dz*.92],.011,.011,5);
    }
  }

  function arch(rot,x,halfWidth) {
    for(const face of [-1,1]) {
      const xFace=x+face*.40;
      for(const side of [-1,1]) {
        const z=side*(halfWidth+.14);
        box('archStone',rot,xFace,1.69,z,.19,3.38,.26);
        box('sandstoneDark',rot,xFace,.15,z,.23,.3,.3);
      }
      const stones=13, seat=3.407;
      for(let i=0;i<stones;i++){
        const a=i*Math.PI/stones+.011,b=(i+1)*Math.PI/stones-.011;
        const shape=new THREE.Shape();
        shape.moveTo(Math.cos(a)*halfWidth,seat+Math.sin(a)*.55);
        shape.lineTo(Math.cos(b)*halfWidth,seat+Math.sin(b)*.55);
        shape.lineTo(Math.cos(b)*(halfWidth+.24),seat+Math.sin(b)*.81+.03);
        shape.lineTo(Math.cos(a)*(halfWidth+.24),seat+Math.sin(a)*.81+.03);
        const geo=new THREE.ExtrudeGeometry(shape,{depth:.097,bevelEnabled:false});
        geo.rotateY(Math.PI/2).translate(xFace-.05,0,0);
        const indexed = withIndex(geo);
        add(i===6?'trim':'archStone',indexed,rot);
      }
    }
  }

  function cart(rot) {
    for(const z of [14.03,15.57]){
      const x=-12.52,y=.43,r=.41;
      const wheel=new THREE.TorusGeometry(r,.052,6,24).translate(x,y,z);
      add('wood',wheel,rot);
      add('iron',new THREE.TorusGeometry(r+.037,.018,5,24).translate(x,y,z),rot);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        rod('wood',rot,[x,y,z],[x+r*Math.cos(a),y+r*Math.sin(a),z],.024);
      }
      rod('iron',rot,[x,y,z-.09],[x,y,z+.09],.063);
    }
    for(const x of [-13.84,-11.16]) for(const z of [14.05,15.55]) box('wood',rot,x,.81,z,.11,.73,.11);
    for(const z of [13.997,15.602]) for(const y of [.46,.73,1.02]) box('wood',rot,-12.5,y,z,2.88,.07,.07);
  }

  function well() {
    rod('rope',0,[-.04,2.68,0],[-.04,1.38,0],.024);
    vessel('wood',0,-.04,1.17,0,.17,.26,
      [[0,0],[.75,0],[1,.98],[.87,1],[.62,.12],[0,.12]]);
    for (const y of [1.23,1.37]){
      add('iron',new THREE.TorusGeometry(.15,.012,4,12).rotateX(-Math.PI/2).translate(-.04,y,0),0);
    }
  }

  function groundDetail(rot) {
    for(let i=0;i<62;i++){
      const x=-57+random()*54,z=13+random()*37,r=.026+random()*.095;
      const geo=new THREE.IcosahedronGeometry(r,0).scale(1,.41,.76)
        .rotateY(random()*Math.PI).translate(x,.016,z);
      add('rubble',withIndex(geo),rot,i>=24,false);
    }
  }

  function finish() {
    const shared = new Map();
    for (const { name, extra, shadows, geometry } of batches.values()) {
      if (!shared.has(name)) {
        const options = materials.material(name) ?? { color: palette[name], roughness: .88 };
        const material = new THREE.MeshStandardMaterial(options);
        if (['cloth', 'cream', 'orange', 'stripeA', 'stripeB', 'canvasRed', 'canvasBlue'].includes(name)) {
          material.side = THREE.DoubleSide;
        }
        materials.bind(material, name);
        shared.set(name, material);
      }
      const mesh = new THREE.Mesh(mergeGeometries(geometry), shared.get(name));
      for(const geo of geometry) geo.dispose();
      mesh.name='sunstone-detail-'+name+(extra?'-extra':'');
      mesh.castShadow=shadows;
      mesh.receiveShadow=true;
      group.add(mesh);
      if(extra) extras.push(mesh);
    }
    batches.clear();
    return level => { for(const mesh of extras) mesh.visible = level === 'high'; };
  }

  return { crate, cloth, pennants, goods, jar, lantern, arch, cart, well, groundDetail, finish };
}

function withIndex(geometry) {
  if (geometry.index) return geometry;
  // Some primitives are non-indexed. An identity index keeps batch attributes compatible.
  geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
  return geometry;
}

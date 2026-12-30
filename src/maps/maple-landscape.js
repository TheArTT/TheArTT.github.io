import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function leafTexture() {
  const rand = random(492), canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  for (let i = 0; i < 510; i++) {
    const a = rand() * 2 * Math.PI, r = Math.sqrt(rand()), x = 256 + Math.cos(a) * r * 222;
    const y = 256 + Math.sin(a) * r * (180 + 26 * Math.sin(4 * a));
    const length = 11 + rand() * 21, hue = 66 + rand() * 33, light = 23 + rand() * 23;
    g.save();
    g.translate(x, y);
    g.rotate(rand() * Math.PI * 2);
    g.fillStyle = `hsl(${hue} 34% ${light}%)`;
    g.beginPath();
    g.moveTo(-length / 2, 0);
    g.quadraticCurveTo(-length * .26, -length * .39, length * .5, 0);
    g.quadraticCurveTo(-length * .22, length * .45, -length / 2, 0);
    g.fill();
    g.strokeStyle = '#b2bd7755';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-length * .4, 0);
    g.lineTo(length * .39, 0);
    g.stroke();
    g.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function mapleLandscape(group, treePositions, plantBeds, hedges, {
  name = 'maple', distantTrees = 34, treeHeight = 4.65,
} = {}) {
  const rand = random(672), map = leafTexture();
  const leaf = new THREE.MeshStandardMaterial({ map, color: '#dadfc4', alphaTest: .47,
    side: THREE.DoubleSide, roughness: .91, emissive: '#485331', emissiveIntensity: .16 });
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(i === 2 ? Math.PI * .37 : i * .42 - .2);
    geo.rotateY(i * Math.PI / 3);
    planes.push(geo);
  }
  const cards = mergeGeometries(planes);
  planes.forEach(geo => geo.dispose());
  const foliage = [], shrubs = [], trunks = [];
  const tint = () => new THREE.Color().setRGB(.69 + rand()*.31, .75 + rand()*.25, .65 + rand()*.25);
  function segment(a, b, base, tip) {
    a = new THREE.Vector3(...a);
    b = new THREE.Vector3(...b);
    const delta = b.clone().sub(a);
    const geo = new THREE.CylinderGeometry(tip, base, delta.length(), 8);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), delta.normalize()));
    geo.translate(...a.lerp(b, .5));
    trunks.push(geo);
  }
  const trees = [...treePositions];
  for (let i = 0; i < distantTrees; i++) {
    const angle = i * Math.PI * 2 / distantTrees, dx = Math.cos(angle), dz = Math.sin(angle);
    const edge = Math.min(83 / Math.abs(dx), 68 / Math.abs(dz)) + rand() * 12;
    trees.push([dx * edge, -.05, dz * edge]);
  }
  for (const [i,[x,y,z]] of trees.entries()) {
    const h = i < treePositions.length ? treeHeight : 5 + rand() * 3;
    const bend = rand() * .5 - .25, start = [x,y,z], fork = [x+bend,y+h*.54,z+.08];
    segment(start, fork, .30, .18);
    segment(fork, [x+bend*.7,y+h,z-.08], .18, .066);
    foliage.push({ x: x+bend, y: y+h+.64, z, s: 3.09, tint: tint() });
    for (let j = 0; j < 8; j++) {
      const angle = j * 2.4 + rand()*.25, reach = (.91+rand()*.78) * (j < 5 ? 1 : .69);
      const ox = Math.cos(angle) * reach, oz = Math.sin(angle) * reach, by = y+h*(.78+j*.027);
      segment([fork[0],fork[1]+j*.085,fork[2]], [x+ox,by,z+oz], .085-j*.004, .011);
      foliage.push({ x: x+ox, y: by+.46, z: z+oz, s: 2.34+rand()*.65, tint: tint() });
      foliage.push({ x: x+ox*.64, y: by+1.05, z: z+oz*.58, s: 1.55+rand()*.61, tint: tint() });
    }
  }
  const wood = new THREE.Mesh(mergeGeometries(trunks), new THREE.MeshStandardMaterial({ color: '#66543e', roughness: .95 }));
  trunks.forEach(geo => geo.dispose());
  wood.castShadow = wood.receiveShadow = true;
  group.add(wood);
  for (const { min, max } of hedges) {
    for (let x = min[0]+.28; x < max[0]; x += .46) for (let z = min[2]+.22; z < max[2]; z += .47) {
      shrubs.push({x,y:max[1]-.12+rand()*.13,z,s:.42+rand()*.15,tint:tint()});
    }
  }
  for (const {min,max,flower} of plantBeds) {
    for (let x = min[0]+.15; x < max[0]; x += .27) for (let z = min[2]+.13; z < max[2]; z += .32) {
      const color = flower && rand() > .53 ? new THREE.Color('#ddb8aa') : tint();
      shrubs.push({x:x+rand()*.07,y:max[1]+.09+rand()*.08,z,s:.29+rand()*.12,tint:color});
    }
  }

  function instances(data, name, shadows) {
    const mesh = new THREE.InstancedMesh(cards, leaf, data.length);
    const dummy = new THREE.Object3D();
    for (const [i,{x,y,z,s,tint: color}] of data.entries()) {
      dummy.position.set(x,y,z);
      dummy.rotation.y = rand() * Math.PI;
      dummy.scale.set(s,s*.86,s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,color);
    }
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }
  // Place the main crown and the outer branches first so Low retains every tree.
  const ordered = [];
  for (const pass of [0,1,2]) for (let i = 0; i < foliage.length; i++) {
    const branch = i % 17;
    const tier = branch === 0 || (branch % 2 && branch <= 9) ? 0 : branch % 2 ? 1 : 2;
    if (tier === pass) ordered.push(foliage[i]);
  }
  const isNear = ({ x, z }) => Math.abs(x) < 70 && Math.abs(z) < 55;
  const treesMesh = instances(ordered.filter(isNear), name + '-leaf-canopies', true);
  const distant = instances(ordered.filter(entry => !isNear(entry)), name + '-distant-canopies', false);
  const nearPerTier = treePositions.length;
  const farPerTier = trees.length - nearPerTier;
  const fewerShrubs = shrubs.filter((_, i) => i % 3 === 0);
  const shrubsMesh = instances([...fewerShrubs, ...shrubs.filter((_, i) => i % 3 !== 0)], name + '-garden-plants', false);
  return level => {
    const layers = level === 'low' ? 6 : level === 'high' ? 17 : 9;
    treesMesh.count = layers * nearPerTier;
    distant.count = (level === 'high' ? 9 : 6) * farPerTier;
    shrubsMesh.count = level === 'low' ? fewerShrubs.length : shrubs.length;
  };
}

export function mapleSky(group, {
  name = 'maple-clear-sky', zenith = '#719bc0', horizon = '#d9e4e6',
} = {}) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zenith: {value: new THREE.Color(zenith)}, horizon: {value: new THREE.Color(horizon)} },
    vertexShader: `varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader: `varying vec3 direction;
      uniform vec3 zenith;
      uniform vec3 horizon;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(direction);
        float h=max(0.0,d.y);
        vec3 sky=mix(horizon,zenith,smoothstep(0.0,.88,pow(h,.48)));
        vec2 p=d.xz/(h+.22)*2.4;
        float cloud=noise(p)*.61+noise(2.04*p)*.24+noise(4.21*p)*.10+noise(8.42*p)*.05;
        float opacity=smoothstep(.57,.76,cloud)*smoothstep(.015,.26,h)*.82;
        vec3 color=mix(sky,vec3(.84,.86,.84),opacity);
        float sun=max(0.0,dot(d,normalize(vec3(28.,44.,22.))));
        color+=vec3(.33,.25,.16)*pow(sun,28.)+vec3(1.,.86,.65)*smoothstep(.99965,.99987,sun);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 18), material);
  sky.name = name;
  sky.renderOrder = 20;
  group.add(sky);
}

export function maplePavement(group) {
  const canvas = document.createElement('canvas'), rand = random(83);
  canvas.width = 2048;
  canvas.height = 320;
  const g = canvas.getContext('2d');
  g.scale(2048 / 60, 320 / 9);
  g.translate(30, 4.5);
  for (let i = 0; i < 145; i++) {
    const x = rand()*59-29.5, z = (rand() > .5 ? 1 : -1) * (1.3 + rand()*3.05);
    const radius = .11 + rand()*.73;
    const gradient = g.createRadialGradient(x,z,0,x,z,radius);
    gradient.addColorStop(0, i % 4 ? '#28231f38' : '#b4a99252');
    gradient.addColorStop(1, '#28231f00');
    g.fillStyle = gradient;
    g.fillRect(x-radius,z-radius,2*radius,2*radius);
  }
  for (const z of [-2.71,-1.34,1.34,2.71]) {
    const gradient = g.createLinearGradient(0,z-.17,0,z+.17);
    gradient.addColorStop(0,'#1c1c1a00');
    gradient.addColorStop(.52,'#1c1c1a27');
    gradient.addColorStop(1,'#1c1c1a00');
    g.fillStyle = gradient;
    g.fillRect(-28,z-.17,56,.34);
  }
  for (let i = 0; i < 22; i++) {
    let x = rand()*56-28, z = (rand() > .5 ? 1 : -1)*(2.9+rand()*1.3);
    const sign = z > 0 ? -1 : 1;
    g.strokeStyle = '#24231f82';
    g.lineWidth = .018 + rand()*.023;
    g.beginPath();
    g.moveTo(x,z);
    for (let j = 0; j < 5; j++) {
      x += (rand()-.45)*.38;
      z += sign * rand()*.29;
      g.lineTo(x,z);
    }
    g.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(60,9);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, transparent:true,
    depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6, roughness:1 }));
  mesh.name = 'maple-asphalt-wear';
  mesh.position.y = .022;
  mesh.receiveShadow = true;
  group.add(mesh);
}

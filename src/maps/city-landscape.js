import { mapleLandscape, mapleSky } from './maple-landscape.js';

export function cityLandscape(group, trees, beds, env) {
  mapleSky(group, { name: 'city-sky', zenith: env.top, horizon: env.bot });
  return mapleLandscape(group, trees, beds, [], { name: 'city', distantTrees: 0, treeHeight: 3.6 });
}

export function citySkyline(B) {
  B.visual([-170,-1.2,-170], [170,-.06,170], 'cityFarConcrete');
  const buildings = ['cityFarConcrete', 'cityFarBrick', 'cityFarPlaster', 'cityFarSiding'];
  for (const distance of [63, 91]) {
    const near = distance === 63;
    for (let side = 0; side < 4; side++) {
      const alongX = side % 2 === 0;
      const sign = side < 2 ? -1 : 1;
      const place = (u0, y0, v0, u1, y1, v1, mat) => {
        const [a, b] = sign < 0 ? [-v1, -v0] : [v0, v1];
        if (alongX) B.visual([u0,y0,a], [u1,y1,b], mat);
        else B.visual([a,y0,u0], [b,y1,u1], mat);
      };
      place(-105,-.058,distance-5,105,-.049,distance-1.6,'asphalt');
      for (let i = 0; i < (near ? 7 : 9); i++) {
        const seed = i * 19 + side * 13 + distance;
        const x = (i - (near ? 3 : 4)) * 17 + (seed % 5) - 2;
        const width = 8.5 + (seed * 7 % 6);
        const v = distance + (seed % 7) - 2;
        const h = near ? 9 + (seed * 17 % 20) : 14 + (seed * 17 % 35);
        const mat = buildings[seed % buildings.length];
        place(x-width/2,-.06,v,x+width/2,h,v+9,mat);
        place(x-width/2-.16,h,v-.16,x+width/2+.16,h+.31,v+9.16,'cityRib');
        place(x-width*.24,h+.31,v+2,x+width*.24,h+1.6,v+6,'cityFarConcrete');
        for (let y = 1.65; y + 1.42 < h; y += 3.1) {
          for (const face of [x-width/2-.022, x+width/2]) {
            place(face,y+.05,v+1.12,face+.022,y+1.04,v+7.82,'cityWindow');
          }
          if (!near) {
            place(x-width*.4,y,v-.035,x+width*.4,y+.7,v,'cityWindow');
            continue;
          }
          for (const offset of [-.32,-.11,.11,.32]) {
            const w = x + width * offset;
            place(w-.63,y,v-.044,w+.63,y+1.31,v,'cityRib');
            const glass = (seed + Math.floor(y) + Math.round(offset*10)) % 8 === 0 ? 'cityBlind' : 'cityWindow';
            place(w-.51,y+.12,v-.062,w+.51,y+1.20,v-.04,glass);
          }
        }
      }
    }
  }
}

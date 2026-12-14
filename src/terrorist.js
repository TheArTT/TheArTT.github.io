import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Attach the outfit to the same joints used by the procedural avatars.
// Avatar batches these pieces by joint after construction.
export function buildTerrorist({ head, torso, hips, arms, legs }, palette) {
  const { suit, kit, cloth, trim, plate, dark, joint, amber, glint } = palette;
  function piece(parent, material, size, position, radius = 0, tilt = 0) {
    const geometry = radius ? new RoundedBoxGeometry(...size, 1, radius) : new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.z = tilt;
    parent.add(mesh);
    return mesh;
  }

  // Oversized hood with a recessed mask, folded collar and amber lenses.
  piece(head, suit, [.435, .41, .43], [0, .185, .025], .135);
  piece(head, trim, [.417, .345, .2], [0, .2, -.112], .095);
  piece(head, dark, [.354, .315, .204], [0, .18, -.132], .09);
  piece(head, kit, [.325, .14, .14], [0, .105, -.188], .053);
  piece(head, dark, [.235, .024, .023], [0, .11, -.252], .009);
  piece(head, kit, [.42, .118, .44], [0, .016, 0], .053, -.08);
  piece(head, suit, [.43, .092, .44], [0, -.024, .028], .04, .1);
  piece(head, dark, [.32, .112, .067], [0, .224, -.222], .032);
  for (const side of [-1, 1]) {
    const x = side * .076;
    piece(head, amber, [.132, .076, .036], [x, .22, -.25], .017, side * .14);
    piece(head, glint, [.062, .013, .008], [x + .014, .236, -.269], .003, side * .14);
    piece(head, kit, [.042, .092, .172], [side * .178, .221, -.153], .02);
  }

  // Jacket, asymmetric sling and a team-coloured panel on the back.
  piece(torso, suit, [.508, .535, .34], [0, .259, 0], .085);
  piece(torso, kit, [.024, .45, .012], [0, .26, -.172]);
  piece(torso, dark, [.503, .081, .338], [0, .032, 0], .035);
  piece(torso, plate, [.31, .178, .02], [0, .317, .17], .01);
  piece(torso, dark, [.07, .66, .037], [0, .28, -.182], .014, -.79);
  piece(torso, joint, [.084, .072, .043], [.146, .425, -.19], .009, -.79);
  piece(torso, dark, [.339, .195, .128], [-.045, .208, -.201], .042, -.18);
  piece(torso, kit, [.298, .129, .044], [-.044, .193, -.262], .022, -.18);
  piece(torso, cloth, [.252, .012, .012], [-.036, .233, -.286], 0, -.18);
  piece(torso, plate, [.079, .044, .01], [-.129, .195, -.286], 0, -.18);
  piece(hips, cloth, [.424, .178, .294], [0, .012, 0], .054);

  for (const [i, { sh, el }] of arms.entries()) {
    const side = i ? 1 : -1;
    const { th, kn } = legs[i];
    piece(sh, suit, [.177, .341, .207], [0, -.125, 0], .063);
    piece(sh, plate, [.182, .075, .214], [0, -.113, 0], .026);
    piece(el, kit, [.152, .269, .165], [0, -.108, 0], .044);
    piece(el, dark, [.158, .068, .17], [0, -.224, 0], .022);
    piece(el, dark, [.146, .174, .169], [0, -.337, -.021], .047);
    piece(el, joint, [.035, .077, .105], [side * .064, -.337, -.025], .016);

    piece(th, cloth, [.207, .431, .227], [0, -.2, 0], .059);
    piece(th, kit, [.068, .18, .171], [side * .098, -.2, .002], .021);
    piece(th, joint, [.074, .05, .18], [side * .1, -.14, .002], .014);
    piece(kn, cloth, [.177, .341, .192], [0, -.125, 0], .051);
    piece(kn, kit, [.163, .145, .062], [0, -.045, -.095], .029);
    piece(kn, dark, [.186, .174, .205], [0, -.301, 0], .038);
    piece(kn, kit, [.2, .135, .315], [0, -.373, -.052], .04);
    piece(kn, dark, [.205, .037, .317], [0, -.435, -.052], .012);
    for (let j = 0; j < 3; j++) {
      piece(kn, joint, [.106, .012, .015], [0, -.25 - j * .024, -.102]);
    }
  }
}

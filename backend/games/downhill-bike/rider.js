// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// The rider: a rigged CC0 character (Quaternius SWAT, via Poly Pizza) put on the bike by code. Hips, spine, head, and both
// arms and legs are aimed every frame (two-bone IK to the handlebar grips and the foot pegs), so the rider leans with
// the bike, stands on the pegs in the air, tucks under boost and goes limp when thrown.
(function () {
  'use strict';
  const T = THREE;
  const b64buf = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion();

  function load() {
    return new Promise((res, rej) => new T.GLTFLoader().parse(b64buf(window.MODEL_DATA.rider), '', g => res(g), rej));
  }
  function build(gltf, colors) {
    const src = gltf.scene, root = new T.Group(), holder = new T.Group(); root.add(holder); holder.add(src);
    const bones = {}; src.traverse(o => { if (o.isBone && !bones[o.name]) bones[o.name] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; } });
    // recolour: the suit takes the bike's trim colour so the rider matches the paint
    src.traverse(o => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m, i) => { const n = (m.name || '').toLowerCase(); if (n === 'swat') { const c = m.clone(); c.color = new T.Color(colors.suit); c.roughness = 0.7; ms[i] = c; } else if (n === 'swat_black') { const c = m.clone(); c.color = new T.Color(colors.pants); ms[i] = c; } else if (n === 'visor') { const c = m.clone(); c.color = new T.Color(0x2a3a4a); c.roughness = 0.15; c.metalness = 0.5; ms[i] = c; } }); o.material = Array.isArray(o.material) ? ms : ms[0]; } });
    src.updateMatrixWorld(true);
    // measure the rest pose in the model's own frame (the character faces +z, y up)
    const rest = {}; for (const k of Object.keys(bones)) rest[k] = bones[k].getWorldPosition(new T.Vector3());
    const L = {};
    return { root, holder, src, bones, L, scale: 1, mode: 'ride' };
  }

  // rotate `bone` so that the direction to `child` points at world position `target`
  function aim(bone, child, target) {
    bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
    bone.getWorldPosition(v1); child.getWorldPosition(v2); v2.sub(v1).normalize(); v3.copy(target).sub(v1).normalize();
    q1.setFromUnitVectors(v2, v3); bone.getWorldQuaternion(q2); q2.premultiply(q1);
    if (bone.parent) { bone.parent.getWorldQuaternion(q3); q3.invert(); q2.premultiply(q3); }
    bone.quaternion.copy(q2); bone.updateMatrixWorld(true);
  }
  // two-bone IK: place `mid` so that root->mid->tip reaches `target`, bending toward `pole`
  const mid = new T.Vector3(), dir = new T.Vector3(), up = new T.Vector3(), side = new T.Vector3();
  function ik(rootB, midB, tipB, l1, l2, target, pole, out) {
    rootB.getWorldPosition(v1); dir.copy(target).sub(v1); let d = dir.length(); dir.normalize();
    d = Math.min(d, l1 + l2 - 0.005);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    up.copy(pole).sub(v1); up.addScaledVector(dir, -up.dot(dir)); if (up.lengthSq() < 1e-6) up.set(0, 1, 0); up.normalize();
    mid.copy(v1).addScaledVector(dir, a).addScaledVector(up, h);
    out.mid.copy(mid); out.tip.copy(v1).addScaledVector(dir, d);
  }

  // Place and pose. Targets are in the parent's frame (the bike: x forward, y up, z across); the rider group is a child of it.
  const IK = { mid: new T.Vector3(), tip: new T.Vector3() };
  function resetBones(r) { for (const [n, q] of r.restQ) r.bones[n].quaternion.copy(q); r.root.rotation.set(0, Math.PI / 2, 0); r.root.updateMatrixWorld(true); }
  function placeHips(r, par, hip) { // move the rider group so the Hips bone sits at `hip` (in the parent's frame)
    r.root.position.set(0, 0, 0); r.root.updateMatrixWorld(true);
    r.bones.Hips.getWorldPosition(v1); par.worldToLocal(v1); r.root.position.copy(hip).sub(v1); r.root.updateMatrixWorld(true);
  }
  function pose(r, par, st) {
    // st: {lean (-1 back .. 1 forward), stand (0..1), tuck (0..1), pitch}
    const B = par, bones = r.bones, lean = st.lean, stand = st.stand, tuck = st.tuck;
    par.updateWorldMatrix(true, false); resetBones(r);
    const W = (x, y, z) => B.localToWorld(new T.Vector3(x, y, z));
    const hipL = new T.Vector3(-0.14 + lean * 0.14 - tuck * 0.05 - stand * 0.04, 0.46 + stand * 0.2 - tuck * 0.1, 0);
    placeHips(r, par, hipL);
    const hipW = B.localToWorld(hipL.clone()), ang = 1.15 - lean * 0.25 - tuck * 0.45 - stand * 0.3 + (st.pitch || 0);
    const dirAt = a => W(Math.cos(a), Math.sin(a), 0).sub(W(0, 0, 0));
    const sp = r.spineLen, d1 = dirAt(ang), d2 = dirAt(ang - 0.05), d3 = dirAt(ang - 0.18 - tuck * 0.1);
    const p1 = hipW.clone().addScaledVector(d1, sp[0]), p2 = p1.clone().addScaledVector(d2, sp[1]), p3 = p2.clone().addScaledVector(d2, sp[2]), p4 = p3.clone().addScaledVector(d3, sp[3]);
    aim(bones.Abdomen, bones.Torso, p1); aim(bones.Torso, bones.Chest || bones.Neck, p2); if (bones.Chest) aim(bones.Chest, bones.Neck, p3); aim(bones.Neck, bones.Head, p4);
    for (const s of ['L', 'R']) {
      const side = s === 'L' ? 1 : -1; // the character's left is the bike's +z
      const ua = bones['UpperArm' + s], la = bones['LowerArm' + s], hand = bones['Wrist' + s] || bones['Index1' + s];
      const gm = B.userData.grips && B.userData.grips[s]; // the real grip on the handlebar, wherever the suspension has it
      const grip = gm ? gm.getWorldPosition(new T.Vector3()).add(W(-0.02 - (st.armsBack || 0), 0, 0).sub(W(0, 0, 0))) : W(0.52 + (st.armsBack || 0), 0.62, side * 0.3), pole = W(0.1, 1.0 + stand * 0.05, side * 0.9);
      ik(ua, la, hand, r.L.upper, r.L.fore, grip, pole, IK); aim(ua, la, IK.mid.clone()); aim(la, hand, IK.tip.clone());
      const th = bones['UpperLeg' + s], sn = bones['LowerLeg' + s], ft = bones['Foot' + s];
      const peg = W(-0.08, -0.27, side * 0.22), kpole = W(1.0, 0.5 - stand * 0.1, side * 0.5);
      ik(th, sn, ft, r.L.thigh, r.L.shin, peg, kpole, IK); aim(th, sn, IK.mid.clone()); aim(sn, ft, IK.tip.clone());
    }
    r.root.updateMatrixWorld(true);
  }
  // thrown off the bike: a loose, flailing pose; the whole group tumbles in the world (the caller moves `par`)
  function limp(r, par, t) {
    const bones = r.bones; par.updateWorldMatrix(true, false); resetBones(r); placeHips(r, par, new T.Vector3(0, 0, 0));
    const wob = (a, b) => Math.sin(t * a + b), sp = r.spineLen, hp = new T.Vector3(); const W = (x, y, z) => par.localToWorld(new T.Vector3(x, y, z));
    const up = a => W(Math.sin(a), Math.cos(a), 0);
    aim(bones.Abdomen, bones.Torso, W(0.0, sp[0], 0)); aim(bones.Torso, bones.Chest || bones.Neck, W(0.1 * wob(7, 1), sp[0] + sp[1], 0.05 * wob(5, 2)));
    aim(bones.Neck, bones.Head, W(0.14 * wob(6, 3), sp[0] + sp[1] + sp[2] + sp[3], 0.08 * wob(4, 0)));
    for (const s of ['L', 'R']) {
      const sd = s === 'L' ? 1 : -1, ua = bones['UpperArm' + s], la = bones['LowerArm' + s], hand = bones['Wrist' + s] || bones['Index1' + s], th = bones['UpperLeg' + s], sn = bones['LowerLeg' + s], ft = bones['Foot' + s];
      const a1 = wob(9, sd * 2), a2 = wob(11, sd);
      ua.getWorldPosition(v1); aim(ua, la, v1.clone().addScaledVector(W(0, 0, 0).sub(W(0, 0, 0)), 0).add(W(0.3 * a1, 0.35 + 0.2 * a2, sd * 0.4).sub(W(0, 0, 0))));
      la.getWorldPosition(v1); aim(la, hand, v1.clone().add(W(0.2 * a2, 0.3, sd * 0.2 + 0.2 * a1).sub(W(0, 0, 0))));
      th.getWorldPosition(v1); aim(th, sn, v1.clone().add(W(0.3 + 0.2 * a1, -0.3, sd * 0.2).sub(W(0, 0, 0))));
      sn.getWorldPosition(v1); aim(sn, ft, v1.clone().add(W(-0.1 + 0.2 * a2, -0.3, 0).sub(W(0, 0, 0))));
    }
    r.root.updateMatrixWorld(true);
  }

  function setup(gltf, colors, height = 1.72) {
    const r = build(gltf, colors);
    // scale to the wanted height: the model's measured height is hips + (head - hips) + a head's worth
    const box = new T.Box3().setFromObject(r.src), h = box.getSize(new T.Vector3()).y; r.scale = height / h; r.holder.scale.setScalar(r.scale);
    r.src.updateMatrixWorld(true);
    // after scaling, re-measure the limb lengths in world units
    const W = n => r.bones[n].getWorldPosition(new T.Vector3());
    r.L = { thigh: W('UpperLegL').distanceTo(W('LowerLegL')), shin: W('LowerLegL').distanceTo(W('FootL')), upper: W('UpperArmL').distanceTo(W('LowerArmL')), fore: W('LowerArmL').distanceTo(W(r.bones['WristL'] ? 'WristL' : 'Index1L')) };
    r.spineLen = [W('Abdomen').distanceTo(W('Torso')), W('Torso').distanceTo(W(r.bones.Chest ? 'Chest' : 'Neck')), r.bones.Chest ? W('Chest').distanceTo(W('Neck')) : 0.05, W('Neck').distanceTo(W('Head'))];
    r.restQ = Object.entries(r.bones).map(([n, b]) => [n, b.quaternion.clone()]);
    r.restQ = r.restQ.filter(([n]) => !/_end$/.test(n));
    return r;
  }
  window.RIDER = { load, setup, pose, limp, aim };
})();

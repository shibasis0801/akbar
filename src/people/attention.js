// Body space faces -Z. Fall off smoothly at the edge of the visual field
// so passers-by can look up without spinning to follow a player behind them.
function smooth(x) {
  x = Math.min(1, Math.max(0, x))
  return x * x * (3 - 2 * x)
}
export function attend(p, yaw, eye, t, speaking, stream, index) {
  const dx = eye.x - p.x,
    dz = eye.z - p.z
  const r2 = dx * dx + dz * dz
  const dy = eye.y - p.y - 1.6 * p.scale
  if (
    r2 > 17.64 ||
    r2 < 0.04 ||
    Math.abs(dy) >= 1.6 ||
    p.cargo ||
    p.launch ||
    p.loop === 'walk' ||
    p.loop === 'stroll'
  ) {
    stream.setXYZW(index, 0, 0, 0, 0)
    return
  }
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const right = c * dx - s * dz,
    ahead = -s * dx - c * dz
  const d = Math.sqrt(r2)
  const moment = t * (0.94 + 0.14 * Math.cos(p.seed)) + p.seed
  const interest = speaking ? 1 : 0.83 * smooth((Math.sin(moment) + 0.62) * 1.33)
  const weight =
    interest *
    smooth((4.2 - d) / 1.9) *
    smooth((ahead / d - 0.08) / 0.58) *
    smooth((1.6 - Math.abs(dy)) / 0.69) *
    smooth((d - 0.2) / 0.49)
  const turn = weight * 0.41 * Math.tanh(-1.64 * Math.atan2(right, ahead))
  const nod = speaking ? 0.042 * Math.sin(4.4 * moment) * Math.cos(1.77 * moment) : 0
  const pitch = weight * (0.19 * Math.tanh(2.6 * Math.atan2(dy, d)) + nod)
  stream.setXYZW(index, Math.sin(turn), Math.cos(turn) - 1, Math.sin(pitch), Math.cos(pitch) - 1)
}

// Apply the same neck pivot to the portraits, their reflections and shadows.
// The attribute stores the difference from identity. Zero means the recorded
// motion plays untouched. Upper neck weights feather the join into the chest.
export const turnHead = `
 if (attention.x!=0. || attention.z!=0.) {
   float influence=dot(rigWeights,vec4(equal(rigBones,vec4(4.)))+
                          .45*vec4(equal(rigBones,vec4(3.))));
   if(influence>0.) {
     float sy=attention.x, cy=1.+attention.y, sx=attention.z, cx=1.+attention.w;
     mat3 turn=mat3(cy,0.,-sy,sy*sx,cx,cy*sx,sy*cx,-sx,cy*cx);
     mat3 tilt=mat3(1.)+(turn-mat3(1.))*influence;
     vec3 joint=vec3(0.,1.452,-.002);
     mat4 offset=mat4(tilt);
     offset[3].xyz=joint-tilt*joint;
     rigNow=rigNow*offset;
   }
 }
`

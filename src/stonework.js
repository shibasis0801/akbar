import { v, col, sin, cos, PI, TAU } from './geometry.js'

// Relief is cut in the plane of each facade. The petals have a folded spine
// and bevelled edges, so the sun picks out a different part through the day.
const dark = 0x914934, red = 0xe38760, buff = 0xffdfae, warm = 0xffb577
function lotus(batch,x,y,z,r,count) {
  const at = (a,d,l) => v(x + r*d*cos(a), y + r*d*sin(a), z + r*l)
  const step = TAU/count
  for (let k=0;k<count;k++) {
    const a=k*step
    for (const [inside,outside,h1,h2,color] of [
      [0.89,1.08,0.07,0.012,dark],
      [0.92,1.02,0.16,0.11,buff],
      [0.81,0.92,0.04,0.16,red],
      [0.14,0.81,0.05,0.04,dark],
      [0.07,0.22,0.29,0.14,buff],
      [0,0.08,0.34,0.29,warm],
    ]) {
      batch.face(at(a,outside,h2),at(a+step,outside,h2),at(a+step,inside,h1),at(a,inside,h1),color)
    }
    const tip=at(a+.5*step,.88,.09), root=at(a+.5*step,.164,.136),
      mid=at(a+.5*step,.565,.27)
    for(const s of [-1,1]){
      const edge=at(a+step*(.5+s*.46),.58,.087)
      batch.face(root,edge,tip,mid,s===1?warm:red)
    }
  }
}

// Concentric borders follow the same cubic as the arch. The large portals
// also have a jointed soffit, visible from directly beneath the arch.
export function archivolt(b,x,y,z,yaw,depth,w,h,curve,sign) {
  const slab=b.slab.frame(x,y,z,yaw)
  const width=Math.min(.27,w*.054)
  for(const f of [-1,1]){
    const front=f*depth*.5
    const point=(t,off,elevation)=>{
      const p=curve.getPoint(t), d=curve.getTangent(t)
      return v(p.x+sign*d.y*off,p.y-sign*d.x*off,front+f*elevation)
    }
    const count=20
    for(let j=0;j<count;j++){
      const t=j/count,u=(j+1)/count
      for(const [inner,outer,lo,hi,c] of [
        [.026,width*.4,.014,.024,dark],
        [width*.4,width*.78,.024,.034,j%2?warm:buff],
        [width*.78,width,.034,.004,red],
      ]){
        slab.face(point(t,inner,lo),point(u,inner,lo),point(u,outer,hi),point(t,outer,hi),c)
      }
      if(depth>1 && f===1){
        const inset=(q,k)=>point(q,-.018,-k*depth)
        slab.face(inset(t,.032),inset(u,.032),inset(u,.968),inset(t,.968),j%2?red:warm)
        for(const band of [.08,.86])
          b.carve.frame(x,y,z,yaw).face(inset(t,band).add(v(-sign*.009,-.009,0)),inset(u,band).add(v(-sign*.009,-.009,0)),inset(u,band+.062).add(v(-sign*.009,-.009,0)),inset(t,band+.062).add(v(-sign*.009,-.009,0)),buff,[0,.002,.5,.002,.5,.247,0,.247])
      }
    }
    // Reverse the relief on the far elevation, keeping its normals and bevels.
    slab.frame(x,y,z,yaw+(f<0?PI:0))
    lotus(slab,sign*w*.364,h*.887,depth*.5,Math.min(w*.091,h*.08),12)
    slab.frame(x,y,z,yaw)
  }
  slab.frame()
  if(depth>1)b.carve.frame()
}

// Three shaft treatments share buffers. A narrow carved register is flanked by
// fillets and stone lozenges. They stop before the bracket and plinth mouldings.
export function shaft(b,x,y,z,h,s,variant){
  const H=h/s, bottom=.98, top=H-1.18, height=top-bottom
  if(height<.43)return
  const slab=b.slab, carving=b.carve
  for(let j=0;j<4;j++){
    const yaw=j*PI/2
    slab.frame(x,y,z,yaw,s)
    carving.frame(x,y,z,yaw,s)
    const middle=(bottom+top)*.5
    for(const side of [-1,1]){
      const p=side*.111
      slab.box(p,middle,.177,.021,height,.025,buff)
      slab.box(p*.79,middle,.178,.012,height,.01,dark)
    }
    const n=Math.ceil(height/.72)
    const k=(variant+j%2)%4, lo=k*.25+.005
    carving.face(v(-.079,bottom,.18),v(.079,bottom,.18),v(.079,top,.18),v(-.079,top,.18),col(0xffede4,1.23),
      [0,lo,0,lo+.24,n,lo+.24,n,lo])
    if(variant!==2){
      for(let k=0;k<=n;k++){
        const y=bottom+height*k/n
        slab.face(v(-.083,y,.186),v(0,y-.097,.192),v(.083,y,.186),v(0,y+.097,.192),warm)
        slab.face(v(-.052,y,.191),v(0,y-.061,.2),v(.052,y,.191),v(0,y+.061,.2),dark)
      }
    }
  }
  slab.frame(x,y,z,0,s)
  for(const j of [bottom,top]){
    const high=j===top
    slab.box(0,j,0,.407,.033,.407,dark)
    slab.box(0,j+(high?.031:-.031),0,.421,.036,.421,buff)
  }
  slab.frame()
  carving.frame()
}

export function causeway(b,yaw){
  const slab=b.slab.frame(0,0,0,yaw)
  // Narrow inlaid runners. Discrete tiles sit within the outer margin of the deck.
  for(const s of [-1,1]){
    const x=.66*s
    slab.box(x,-.011,9.56,.2,.028,10.15,dark)
    for(const u of [-1,1])slab.box(x+.089*u,.002,9.56,.014,.006,10.15,buff)
    for(let k=0;k<36;k++){
      const z=4.64+.281*k
      slab.face(v(x-.076,.004,z),v(x,.004,z+.13),v(x+.076,.004,z),v(x,.004,z-.13),k%2?buff:red)
      slab.face(v(x-.036,.005,z),v(x,.005,z+.062),v(x+.036,.005,z),v(x,.005,z-.062),k%2?dark:warm)
    }
  }
  slab.frame()
}

export function ceiling(b,x,z,y,w,d,cols,rows){
  // Carved cross beams and square recessed fields in the open lower hall.
  const dx=w/cols,dz=d/rows
  for(let i=0;i<=cols;i++)b.slab.box(x-w/2+dx*i,y-.127,z,.33,.26,d,red)
  for(let j=0;j<=rows;j++)b.slab.box(x,y-.107,z-d/2+dz*j,w,.23,.32,warm)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const X=x-w/2+(i+.5)*dx,Z=z-d/2+(j+.5)*dz
    for(const s of [-1,1]){
      b.slab.box(X+s*(dx*.5-.26),y-.05,Z,.082,.12,dz-.43,buff)
      b.slab.box(X,y-.05,Z+s*(dz*.5-.26),dx-.43,.12,.082,buff)
    }
    for(let k=0;k<3;k++)b.slab.cyl(X,y-.045-.042*k,Z,.47-k*.122,.53-k*.122,.072,[dark,warm,red][k],8)
    b.slab.cyl(X,y-.186,Z,.088,.15,.085,buff,12)
  }
}

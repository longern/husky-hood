// Copyright 2020 The MediaPipe Authors. Apache-2.0 (vendor/APACHE-2.0.txt).
// Adapted data from google-ai-edge/mediapipe: face_blendshapes_graph.cc,
// canonical_face_model.obj and geometry_pipeline_metadata_landmarks.pbtxt.
// Keep only the 33 weighted landmarks and the blendshape input order.
const basis=[
 [4,0.070909939706326,0,-0.46317,7.58658],
 [6,0.032100144773722,0,2.473255,5.788627],
 [10,0.008446550928056,0,8.261778,4.481535],
 [33,0.058724168688059,-4.445859,2.663991,3.173422],
 [54,0.007667080033571,-6.279331,6.615427,1.42585],
 [67,0.009078059345484,-3.523964,8.005976,3.729163],
 [117,0.009791937656701,-5.258659,0.945811,2.974312],
 [119,0.014565368182957,-3.300681,0.861641,3.872784],
 [121,0.018591361120343,-1.820731,1.467954,4.224124],
 [127,0.005197994410992,-7.743095,2.364999,-2.005167],
 [129,0.120625205338001,-1.785794,-0.978284,4.85047],
 [132,0.005560018587857,-7.270895,-2.890917,-2.252455],
 [133,0.05328618362546,-1.856432,2.585245,3.757904],
 [136,0.066890455782413,-5.085276,-7.17859,0.714711],
 [143,0.014816547743976,-6.407571,2.236021,1.560843],
 [147,0.014262833632529,-6.234883,-1.94443,1.663542],
 [198,0.025462191551924,-1.246815,0.230297,5.681036],
 [205,0.047252278774977,-3.832928,-1.537326,4.137731],
 [263,0.058724168688059,4.445859,2.663991,3.173422],
 [284,0.007667080033571,6.279331,6.615427,1.42585],
 [297,0.009078059345484,3.523964,8.005976,3.729163],
 [346,0.009791937656701,5.258659,0.945811,2.974312],
 [348,0.014565368182957,3.300681,0.861641,3.872784],
 [350,0.018591361120343,1.820731,1.467954,4.224124],
 [356,0.005197994410992,7.743095,2.364999,-2.005167],
 [358,0.120625205338001,1.785794,-0.978284,4.85047],
 [361,0.005560018587857,7.270895,-2.890917,-2.252455],
 [362,0.05328618362546,1.856432,2.585245,3.757904],
 [365,0.066890455782413,5.085276,-7.17859,0.714711],
 [372,0.014816547743976,6.407571,2.236021,1.560843],
 [376,0.014262833632529,6.234883,-1.94443,1.663542],
 [420,0.025462191551924,1.246815,0.230297,5.681036],
 [425,0.047252278774977,3.832928,-1.537326,4.137731]
]
const subset=[
 0, 1, 4, 5, 6, 7, 8, 10, 13, 14, 17, 21, 33, 37, 39,
 40, 46, 52, 53, 54, 55, 58, 61, 63, 65, 66, 67, 70, 78, 80,
 81, 82, 84, 87, 88, 91, 93, 95, 103, 105, 107, 109, 127, 132, 133,
 136, 144, 145, 146, 148, 149, 150, 152, 153, 154, 155, 157, 158, 159, 160,
 161, 162, 163, 168, 172, 173, 176, 178, 181, 185, 191, 195, 197, 234, 246,
 249, 251, 263, 267, 269, 270, 276, 282, 283, 284, 285, 288, 291, 293, 295,
 296, 297, 300, 308, 310, 311, 312, 314, 317, 318, 321, 323, 324, 332, 334,
 336, 338, 356, 361, 362, 365, 373, 374, 375, 377, 378, 379, 380, 381, 382,
 384, 385, 386, 387, 388, 389, 390, 397, 398, 400, 402, 405, 409, 415, 454,
 466, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477
]
const names={1:'browDownLeft',2:'browDownRight',3:'browInnerUp',9:'eyeBlinkLeft',10:'eyeBlinkRight',
 25:'jawOpen',32:'mouthFunnel',38:'mouthPucker',44:'mouthSmileLeft',45:'mouthSmileRight',
 46:'mouthStretchLeft',47:'mouthStretchRight'}

const sum=basis.reduce((v,p)=>v+p[1],0)
const mean=[2,3,4].map(i=>basis.reduce((v,p)=>v+p[1]*p[i],0)/sum)
for(const p of basis)for(let i=0;i<3;i++)p[i+2]-=mean[i]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

// A uniform scale in the unprojected points cancels in the rotation.
// Fit only the rotation (orthogonal polar factor of weighted covariance).
function orientation(points,aspect){
 const f=2*Math.tan(63*Math.PI/360)
 const depth=points.reduce((s,p)=>s+p.z,0)/points.length
 let columns=[[0,0,0],[0,0,0],[0,0,0]]
 for(const [index,weight,...ref] of basis){
  const p=points[index],z=1+(p.z-depth)*aspect*f
  const position=[(p.x-.5)*aspect*f*z,(.5-p.y)*f*z,-z]
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)columns[i][j]+=weight*ref[i]*position[j]
 }
 for(let iter=0;iter<9;iter++){
  const [a,b,c]=columns
  const cof=[cross(b,c),cross(c,a),cross(a,b)]
  const det=dot(a,cof[0])
  if(!(det>1e-12))return null
  const scale=Math.sqrt(Math.hypot(...cof.flat())/(det*Math.hypot(...columns.flat())))
  columns=columns.map((col,i)=>col.map((v,j)=>.5*(scale*v+cof[i][j]/(scale*det))))
 }
 return columns.flatMap(c=>[...c,0])
}

export async function faceResult(blend,points,width,height){
 const data=orientation(points,width/height)
 if(!data)return null
 const input=new Float32Array(subset.length*4)
 for(let i=0;i<subset.length;i++){
  const p=points[subset[i]]
  input[4*i]=p.x*width;input[4*i+1]=p.y*height
 }
 const [scores]=await blend(input)
 const categories=Object.entries(names).map(([i,categoryName])=>({categoryName,score:scores[i]}))
 return {faceLandmarks:[points],faceBlendshapes:[{categories}],facialTransformationMatrixes:[{data}]}
}

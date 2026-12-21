// Run via gnm-benchmark.py. Keep the reference expressions separate
// from the solver inputs. Each pose is independent after calibration.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createGlrTracker} from '../model/live/glr-track.mjs'
import {solveGLR} from '../model/live/glr-solve.mjs'

const trials=JSON.parse(readFileSync(0,'utf8'))
const variance=new Float32Array(729).fill(1)
for(const gnm of [false,true]){
 const error={blink:0,jaw:0,smile:0,pucker:0}
 let total=0
 for(const [neutral,frames] of trials){
  const tracker=createGlrTracker(gnm)
  const measure=xy=>tracker.measure(Float32Array.from(xy),variance,null,false,0)
  const home=measure(neutral)
  tracker.calibrate(home.identity,home.xr?.rest)
  for(const [xy,[left,right,jaw,smile,pucker]] of frames){
   tracker.clear()
   const result=solveGLR(measure(xy),home)
   assert.ok(result,'missed pose')
   error.blink+=(Math.abs(result.l-left)+Math.abs(result.r-right))/2
   error.jaw+=Math.abs(result.jaw-.018-jaw)
   error.smile+=Math.abs(result.wide-smile)
   error.pucker+=Math.abs(result.round-pucker)
   total++
  }
 }
 for(const k in error)error[k]=+(error[k]/total).toFixed(5)
 console.log(gnm?'GLR-Small + GNM':'GLR-Small',total,'poses, MAE',error)
}

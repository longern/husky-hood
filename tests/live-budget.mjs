import {test} from 'node:test'
import assert from 'node:assert/strict'
import {liveBudget} from '../model/live/live-budget.mjs'

test('completed render rate and usable face samples are independent',()=>{
 const budget=liveBudget()
 for(let i=0;i<19;i++)budget.rendered()
 for(let i=0;i<24;i++)budget.tracked()
 assert.equal(budget.sample(950),undefined)
 assert.deepEqual(budget.sample(1000),{render:19,face:24})
 assert.equal(budget.level,0)
 assert.deepEqual(budget.sample(2000),{render:0,face:0})
 assert.equal(budget.level,3)
 assert.equal(budget.ratio(390,716,3),.75)
 for(let sec=3;sec<=14;sec++){
  for(let i=0;i<45;i++)budget.rendered()
  budget.sample(sec*1000)
 }
 assert.equal(budget.level,0)
 assert.equal(budget.ratio(390,716,3),1.5)
 assert.ok(budget.ratio(3840,2160,1)<.51)
 budget.reset(18000)
 assert.equal(budget.sample(26000),undefined)
 assert.equal(budget.level,0)
})

test('deadlines sustain fractional pose cadence and never build a face backlog',()=>{
 const budget=liveBudget()
 const count=(at,available=true)=>{
  let pose=0,face=0
  for(let i=0;i<30;i++){
   const req=budget.request(at+i*1000/30,available)
   pose+=+req.poseDue;face+=+req.faceDue
  }
  return {pose,face}
 }
 assert.deepEqual(count(0),{pose:14,face:30})
 assert.deepEqual(count(1000,false),{pose:14,face:0})
 budget.sample(1000)
 budget.sample(2000)
 assert.deepEqual(count(2000),{pose:12,face:15})
 assert.deepEqual(budget.request(5100,true),{poseDue:true,faceDue:true})
 assert.deepEqual(budget.request(5110,true),{poseDue:false,faceDue:false})
})

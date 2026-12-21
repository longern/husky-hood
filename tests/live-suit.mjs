import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BufferGeometry,Float32BufferAttribute} from 'three'
import {packSuit} from '../model/live/suit-morph.mjs'

test('the sparse suit keeps empty vertices, normal-only changes and target order',async()=>{
 const geometry=new BufferGeometry()
 const vectors=(...items)=>new Float32BufferAttribute(items.flat(),3)
 const zero=[0,0,0],x=[1,0,0],y=[0,1,0],z=[0,0,1]
 geometry.setAttribute('position',vectors(x,y,z))
 geometry.setAttribute('normal',vectors(z,z,y))
 geometry.morphAttributes.position=[vectors(zero,zero,x),vectors(zero,zero,y)]
 geometry.morphAttributes.normal=[vectors(y,zero,zero),vectors(zero,zero,z)]
 const packed=await packSuit(geometry,new AbortController().signal)
 const row=i=>Array.from(packed.slice(i*8,i*8+8))
 assert.equal(packed.length,6*8)
 assert.deepEqual(row(0),[...x,3,...z,4])
 assert.deepEqual(row(1),[...y,4,...z,4])
 assert.deepEqual(row(2),[...z,4,...y,6])
 assert.deepEqual(row(3),[...zero,0,...y,0])
 assert.deepEqual(row(4),[...x,0,...zero,0])
 assert.deepEqual(row(5),[...y,1,...z,0])
})

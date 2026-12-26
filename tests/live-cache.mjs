import {loadAvatar,readAvatar} from '../model/live/avatar-source.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {readMotionAsset,assetReader} from '../model/live/remote-assets.mjs'

const baseURI='https://example.test/project/docs/'
const name='../live/S18-Live-1.0.vrm'
const data=Uint8Array.of(10,20,30,40)
const sha256=createHash('sha256').update(data).digest('hex')
const asset={url:name+'?v='+sha256.slice(0,12),bytes:data.length,sha256}
const key=new URL(asset.url,baseURI).href
const old=new URL(name+'?v=previous',baseURI).href

function setup(t){
 const records=new Map()
 const cache={
  match:async key=>records.get(key)?.clone(),
  put:async(key,res)=>records.set(key,res),
  delete:async req=>records.delete(req.url??req),
  keys:async url=>[...records.keys()].filter(s=>!url||s.split('?')[0]===url.split('?')[0]).map(url=>({url}))
 }
 const prior={document:globalThis.document,caches:globalThis.caches}
 t.after(()=>{for(const [key,value] of Object.entries(prior)){
  if(value===undefined)delete globalThis[key]
  else globalThis[key]=value
 }})
 globalThis.document={baseURI}
 globalThis.caches={open:async()=>cache}
 const network=t.mock.method(globalThis,'fetch',async()=>new Response(data))
 return {records,network,cache}
}
const load=async(signal=new AbortController().signal)=>new Uint8Array(await readMotionAsset(asset,signal))

test('cached VRM is verified, reused and retired only after a successful replacement',async t=>{
 const {records,network}=setup(t)
 const other=new URL('Live-Hands.bin?v=test',baseURI).href
 records.set(other,new Response('other model'))
 records.set(old,new Response('previous version'))
 records.set(key,new Response('oops'))
 assert.deepEqual(await load(),data)
 assert.deepEqual(await load(),data)
 assert.equal(network.mock.callCount(),1)
 assert.ok(records.has(other)&&records.has(key)&&!records.has(old))
 network.mock.mockImplementation(async()=>new Response('oops'))
 records.set(old,new Response('previous version'))
 records.delete(key)
 await assert.rejects(load(),/digest/)
 assert.ok(records.has(old)&&!records.has(key))
})

test('a stale Pages response retries once, validates the replacement and caches the canonical version',async t=>{
 const {network,records}=setup(t)
 for(const stale of [new Response(null,{status:404}),new Response('abc'),new Response('oops'),new Response('abcde')]){
  records.clear()
  const requested=[]
  network.mock.mockImplementation(async url=>{
   requested.push(String(url))
   return requested.length===1?stale:new Response(data)
  })
  assert.deepEqual(await load(),data)
  assert.deepEqual(await load(),data)
  assert.deepEqual(requested,[key,key+'&retry=1'])
  assert.deepEqual([...records.keys()],[key])
 }
 records.clear()
 network.mock.resetCalls()
 network.mock.mockImplementation(async()=>new Response('oops'))
 await assert.rejects(load(),/Invalid digest/)
 assert.equal(network.mock.callCount(),2)
 assert.equal(records.size,0)
})

test('blocked storage and quota failure still permit a verified download',async t=>{
 const {records,cache,network}=setup(t)
 records.set(old,new Response('previous version'))
 cache.put=async()=>{throw Error('quota')}
 assert.deepEqual(await load(),data)
 assert.ok(records.has(old))
 globalThis.caches.open=async()=>{throw Error('denied')}
 assert.deepEqual(await load(),data)
 assert.equal(network.mock.callCount(),2)
})

test('aborting a cache read neither evicts valid bytes nor starts a new fetch',async t=>{
 const {records,network}=setup(t)
 records.set(key,new Response(data))
 const controller=new AbortController()
 await assert.rejects(readMotionAsset(asset,controller.signal,()=>controller.abort()),{name:'AbortError'})
 assert.ok(records.has(key))
 assert.equal(network.mock.callCount(),0)
})

test('parallel runtime and weight reads report aggregate progress and clear only obsolete entries',async t=>{
 const {records}=setup(t)
 records.set(old,new Response('obsolete'))
 const steps=[]
 const files={a:[key,4,sha256],b:[key+'-b',4,sha256]}
 const load=await assetReader('private-test',files,s=>steps.push(parseInt(s.split('·')[1])))
 await Promise.all([load('a'),load('b')])
 assert.equal(steps.at(-1),100)
 assert.ok(steps.every((n,i)=>n<=100&&(!i||n>=steps[i-1])))
 assert.equal(records.size,2)
 assert.ok(!records.has(old))
})

test('online entry is lightweight and shares versioned cache metadata with the homepage',()=>{
 const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
 const live=read('live/index.html')
 assert.ok(live.length<12000)
 assert.doesNotMatch(live,/id="pkg-|serviceWorker/)
 const catalog=text=>JSON.parse(text.match(/id="assets">([^<]+)</)[1])
 const common=catalog(read('index.html')),separate=catalog(live)
 for(const kind of ['avatar','husky2','shiba','tiger','graydog','tracking','poseFull','poseLite','face','hands','hmr','glr']){
  const resource=common[kind]
  assert.deepEqual(resource,separate[kind])
  const raw=readFileSync(new URL('../docs/'+resource.name,import.meta.url))
  assert.equal(resource.bytes,raw.length)
  assert.equal(resource.sha256,createHash('sha256').update(raw).digest('hex'))
 }
 assert.doesNotMatch(read('docs/studio.js'),/serviceWorker|WebGPURenderer/)
})

test('avatar worker can be cancelled without starting a second download',async t=>{
 const {network}=setup(t)
 const controller=new AbortController()
 let terminated=0
 const job=loadAvatar(()=>({postMessage(){},terminate(){terminated++}}),asset,controller.signal)
 controller.abort()
 await assert.rejects(job,{name:'AbortError'})
 assert.equal(terminated,1)
 assert.equal(network.mock.callCount(),0)
})

test('a reported VRM verification failure is not retried on the page',async t=>{
 const {network}=setup(t)
 const job=loadAvatar(()=>({
  postMessage(){this.onmessage({data:{error:'Invalid digest'}})},
  terminate(){}
 }),asset,new AbortController().signal)
 await assert.rejects(job,/Invalid digest/)
 assert.equal(network.mock.callCount(),0)
})

test('a verified VRM yields a reusable download blob',async t=>{
 setup(t)
 const blob=await readAvatar(asset,new AbortController().signal)
 assert.equal(blob.type,'model/gltf-binary')
 assert.deepEqual(new Uint8Array(await structuredClone(blob).arrayBuffer()),data)
 assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),data)
})

test('automatic resume never downloads a missing or corrupt avatar',async t=>{
 const {records,network}=setup(t)
 const resume=()=>readMotionAsset({...asset,cacheOnly:true},new AbortController().signal)
 await assert.rejects(resume(),/unavailable/)
 records.set(key,new Response('wrong'))
 await assert.rejects(resume(),/unavailable/)
 assert.ok(!records.has(key))
 records.set(key,new Response(data))
 assert.deepEqual(new Uint8Array(await resume()),data)
 assert.equal(network.mock.callCount(),0)
})

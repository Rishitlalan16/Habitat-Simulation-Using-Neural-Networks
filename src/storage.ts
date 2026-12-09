import {cols,rows} from './sim/environment'

function db():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('my-world',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('saves')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
}
export async function saveWorld(value:unknown){
  const database=await db()
  try{await new Promise<void>((resolve,reject)=>{
    const tx=database.transaction('saves','readwrite')
    tx.objectStore('saves').put(value,'classic')
    tx.oncomplete=()=>resolve()
    tx.onerror=()=>reject(tx.error)
  })}finally{database.close()}
}
export async function loadWorld(){
  const database=await db()
  const read=(key:string)=>new Promise<unknown>((resolve,reject)=>{
    const request=database.transaction('saves').objectStore('saves').get(key)
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
  })
  try{
    const classic=await read('classic')
    if(classic)return classic
    const previous=await read('latest')
    if(previous&&![2400,cols*rows].includes((previous as {map?:Uint8Array}).map?.length??0)){
      throw new Error('This save belongs to the society version.')
    }
    return previous
  }finally{database.close()}
}
export function download(name:string,content:string,type='application/json'){
  const url=URL.createObjectURL(new Blob([content],{type}))
  const link=document.createElement('a');link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function csv(rows:object[]){
  return rows.length?[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).map(value=>'"'+String(value).replaceAll('"','""')+'"').join(','))].join('\n'):''
}

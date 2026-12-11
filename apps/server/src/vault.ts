import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { Connection } from '@tavern/contracts'
import { reference } from './profiles.ts'

export const powershell=join(process.env.SystemRoot??'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
const pathFor=(root:string,p:Connection)=>join(root,reference(p)+'.dpapi')
function localKey(root:string){
  const keyFile=join(root,'.vault.key')
  if(existsSync(keyFile)) return readFileSync(keyFile)
  const key=randomBytes(32)
  writeFileSync(keyFile,key,{flag:'wx',mode:0o600})
  return key
}
export function localSeal(root:string,data:Buffer,aad:Buffer){
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',localKey(root),iv)
  cipher.setAAD(aad)
  const enc=Buffer.concat([cipher.update(data),cipher.final()])
  return Buffer.concat([iv,cipher.getAuthTag(),enc])
}
export function localUnseal(root:string,payload:Buffer,aad:Buffer){
  const iv=payload.subarray(0,12),tag=payload.subarray(12,28),enc=payload.subarray(28)
  const decipher=createDecipheriv('aes-256-gcm',localKey(root),iv)
  decipher.setAAD(aad)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(enc),decipher.final()])
}
function dpapi(action:'Protect'|'Unprotect',data:Buffer,p:Connection){
  const input=JSON.stringify([data.toString('base64'),Buffer.from(JSON.stringify([p.id,p.base])).toString('base64')])
  const command=`$ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.Security
    $v = [Console]::In.ReadToEnd() | ConvertFrom-Json
    $data = [Convert]::FromBase64String($v[0])
    $entropy = [Convert]::FromBase64String($v[1])
    try {
      $result = [Security.Cryptography.ProtectedData]::${action}($data,$entropy,'CurrentUser')
      [Console]::OpenStandardOutput().Write($result,0,$result.Length)
    } finally {
      [Array]::Clear($data,0,$data.Length)
      if ($result) { [Array]::Clear($result,0,$result.Length) }
    }`
  return execFileSync(powershell,['-NoProfile','-NonInteractive','-Command',command],
    {windowsHide:true,timeout:5000,stdio:['pipe','pipe','ignore'],input,maxBuffer:8192})
}

// The host accepts new input but never exposes an unlock operation to the browser.
export function storeCredential(root:string,p:Connection,key:string){
  const path=pathFor(root,p),temp=path+'.'+randomUUID()
  const plain=Buffer.from(key,'utf16le')
  try {
    const sealed=process.platform==='win32'?dpapi('Protect',plain,p):localSeal(root,plain,Buffer.from(JSON.stringify([p.id,p.base])))
    writeFileSync(temp,sealed,{flag:'wx',flush:true,mode:0o600})
    renameSync(temp,path)
  }catch{
    try{rmSync(temp,{force:true})}catch{ /* Only ciphertext could remain. */ }
    throw Error('credential-storage')
  }finally{plain.fill(0)}
}

export function deleteCredential(root:string,p:Connection){
  try{rmSync(pathFor(root,p),{force:true})}catch{throw Error('credential-storage')}
}

export function unlock(root:string,p:Connection) {
  try {
    const raw=readFileSync(pathFor(root,p))
    const bytes=process.platform==='win32'?dpapi('Unprotect',raw,p):localUnseal(root,raw,Buffer.from(JSON.stringify([p.id,p.base])))
    try {
      const key=bytes.toString('utf16le')
      if(!/^[!-~]{8,1024}$/.test(key)) throw Error()
      return key
    } finally { bytes.fill(0) }
  } catch { throw Error('credential-unavailable') }
}

import {createHash,randomUUID} from 'node:crypto'
import {lstatSync,mkdirSync,readFileSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {characterAssetId} from '@tavern/contracts'
import {ensure} from '@tavern/core'

export const assetLimit=20*1024*1024
const dimensionLimit=8192
const storedDimension=2560
function imageSignature(input:Buffer){
  if(input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png'
  if(input[0]===255&&input[1]===216&&input[2]===255)return 'jpeg'
  if(input.toString('ascii',0,4)==='RIFF'&&input.toString('ascii',8,12)==='WEBP')return 'webp'
  return null
}

export class CharacterAssets {
  private decoding=false
  private readonly directory:string
  constructor(dataRoot:string){
    this.directory=join(realpathSync(dataRoot),'character-assets')
  }
  private path(input:unknown,create=false){
    const id=characterAssetId.parse(input)
    if(create)mkdirSync(this.directory,{recursive:true,mode:0o700})
    const directory=lstatSync(this.directory,{throwIfNoEntry:false})
    ensure(!directory||(directory.isDirectory()&&!directory.isSymbolicLink()&&realpathSync(this.directory)===this.directory),'unsafe-asset-path')
    return join(this.directory,id+'.webp')
  }
  private file(path:string){
    const stat=lstatSync(path,{throwIfNoEntry:false})
    ensure(!stat||(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1),'unsafe-asset-path')
    return stat
  }
  has(id:string){return !!this.file(this.path(id))}
  async normalize(input:Buffer){
    ensure(Buffer.isBuffer(input)&&input.length>0&&input.length<=assetLimit,'asset-size')
    const format=imageSignature(input)
    ensure(format,'invalid-image')
    ensure(!this.decoding,'asset-busy')
    this.decoding=true
    let pixels:Buffer
    try {
      const image=sharp(input,{limitInputPixels:dimensionLimit**2,failOn:'warning',animated:false})
      const meta=await image.metadata()
      ensure(meta.format===format&&meta.width>0&&meta.height>0,'invalid-image')
      ensure(meta.width<=dimensionLimit&&meta.height<=dimensionLimit,'asset-dimensions')
      ensure((meta.pages??1)===1,'animated-image')
      pixels=await image.rotate().resize(storedDimension,storedDimension,{fit:'inside',withoutEnlargement:true})
        .webp({quality:88}).toBuffer()
    }catch(error){
      const known=error instanceof Error?error.message:''
      throw Error(['asset-dimensions','animated-image'].includes(known)?known:'invalid-image')
    }finally{this.decoding=false}
    ensure(pixels.length<=assetLimit,'asset-size')
    return pixels
  }
  async upload(input:Buffer){return {id:this.storeNormalized(await this.normalize(input)).id}}
  storeNormalized(pixels:Buffer){
    const id=createHash('sha256').update(pixels).digest('hex')
    const path=this.path(id,true)
    const created=!this.file(path)
    if(created){
      const temp=path+'.'+randomUUID()
      writeFileSync(temp,pixels,{flag:'wx',mode:0o600})
      try {renameSync(temp,path)}catch(error){unlinkSync(temp);throw error}
    }
    return {id,created}
  }
  read(id:string){
    const path=this.path(id)
    const file=this.file(path)
    ensure(file&&file.size<=assetLimit,'unknown-asset')
    const bytes=readFileSync(path)
    ensure(createHash('sha256').update(bytes).digest('hex')===id,'unsafe-asset-path')
    return bytes
  }
  remove(id:string,referenced:(id:string)=>boolean){
    const path=this.path(id)
    ensure(!referenced(id),'asset-in-use')
    if(this.file(path))unlinkSync(path)
  }
}

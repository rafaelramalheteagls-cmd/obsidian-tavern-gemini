import {createHash,randomUUID} from 'node:crypto'
import sharp from 'sharp'
import {attachCard,decodeCard,projectCard} from '@tavern/compatibility'
import {cardTicket,characterFields,characterTags,confirmCardImport,reviewCardExport,
  type CardExportPreview,type CardImportPreview,type CharacterFields} from '@tavern/contracts'
import {ensure,type CardSource} from '@tavern/core'
import type {CharacterAssets} from './character-assets.ts'
import type {CharacterLibraryService} from './characters.ts'

const lifetime=5*60*1000
type StagedImport={preview:CardImportPreview;expires:number;fields:CharacterFields;tags:string[];source:CardSource;image?:Buffer}
type StagedExport={preview:CardExportPreview;expires:number;body:Buffer;type:string}
export class CardTransfer {
  private imports=new Map<string,StagedImport>()
  private exports=new Map<string,StagedExport>()
  constructor(private library:CharacterLibraryService,private assets:CharacterAssets,
    private referenced:(id:string)=>boolean,private now=Date.now){}

  private cache<T extends {expires:number}>(map:Map<string,T>,owner:string,value:T){
    for(const [key,item] of map)if(item.expires<=this.now())map.delete(key)
    if(!map.has(owner))ensure(map.size<8,'card-stage-full')
    map.set(owner,value)
  }
  private staged<T extends {expires:number;preview:{ticket:string}}>(map:Map<string,T>,owner:string,ticket:string){
    const current=map.get(owner)
    ensure(current?.preview.ticket===ticket&&current.expires>this.now(),'card-stage-expired')
    return current
  }

  async preview(owner:string,input:Buffer,fallback=false):Promise<CardImportPreview>{
    this.imports.delete(owner)
    const decoded=decodeCard(input,fallback)
    const fields=characterFields.parse(decoded.fields)
    const tags=[...new Map(characterTags.parse(decoded.tags).map(tag=>[tag.toLowerCase(),tag])).values()]
    const digest=createHash('sha256').update(input).digest('hex')
    const warnings=[...decoded.warnings,'imported-behavior-inactive']
    if((['name','creator','characterVersion'] as const).some(key=>fields[key]!==decoded.fields[key])||
      JSON.stringify(decoded.tags)!==JSON.stringify(tags))
      warnings.push('fields-normalized')
    const {format,origin,container,outer,extra}=decoded
    const source={digest,format,origin,container,outer,extra,warnings}
    ensure(Buffer.byteLength(JSON.stringify(fields),'utf8')<=256*1024&&
      Buffer.byteLength(JSON.stringify({fields,source}),'utf8')<=512*1024,'character-too-large')
    const image=decoded.image?await this.assets.normalize(Buffer.from(decoded.image)):undefined
    const duplicates=this.library.matchesCard(fields.name,digest)
    const preview:CardImportPreview={ticket:randomUUID(),format,container,name:fields.name,description:fields.description,
      greetings:fields.alternateGreetings.length,loreEntries:Array.isArray(fields.lorebook?.entries)?fields.lorebook.entries.length:0,
      tags,image:!!image,warnings,duplicates}
    this.cache(this.imports,owner,{preview,expires:this.now()+lifetime,fields,tags,source,...(image?{image}:{})})
    return preview
  }
  image(owner:string,ticket:string){
    const pending=this.staged(this.imports,owner,ticket)
    ensure(pending.image,'unknown-asset')
    return pending.image
  }
  confirm(owner:string,input:unknown){
    const choice=confirmCardImport.parse(input)
    const pending=this.staged(this.imports,owner,choice.ticket)
    let current
    if(choice.mode==='revision'){
      ensure(pending.preview.duplicates.some(item=>item.id===choice.id&&item.revision===choice.expectedRevision),'card-target-mismatch')
      current=this.library.editor(choice.id)
      ensure(current.character.revision===choice.expectedRevision,'stale')
    }
    const stored=pending.image?this.assets.storeNormalized(pending.image):undefined
    try{
      const fields={...pending.fields,privateNotes:current?.revision.fields.privateNotes??'',
        avatar:stored?.id??current?.revision.fields.avatar??null,cover:current?.revision.fields.cover??null}
      const result=this.library.save({
        ...(choice.mode==='revision'?{id:choice.id,expectedRevision:choice.expectedRevision}:{}),
        fields,tags:pending.tags,collections:current?.character.collections??[]
      },pending.source)
      this.imports.delete(owner)
      return {id:result.character.id,revision:result.revision.number,name:result.revision.fields.name,archived:result.character.archived}
    }catch(error){
      if(stored?.created&&!this.referenced(stored.id))this.assets.remove(stored.id,this.referenced)
      throw error
    }
  }
  cancel(owner:string,input:unknown){
    const {ticket}=cardTicket.parse(input)
    for(const map of [this.imports,this.exports])
      if(map.get(owner)?.preview.ticket===ticket)map.delete(owner)
    return {cancelled:true}
  }
  async reviewExport(owner:string,input:unknown):Promise<CardExportPreview>{
    this.exports.delete(owner)
    const request=reviewCardExport.parse(input)
    const card=this.library.cardRevision(request.id,request.revision)
    const fields=card.revision.fields
    const png=request.target.endsWith('-png')
    const projection=projectCard(fields,card.character.tags,card.revision.source,request.target)
    let body=Buffer.from(projection.text,'utf8')
    if(png){
      const artwork=fields.avatar?sharp(this.assets.read(fields.avatar)):
        sharp({create:{width:192,height:192,channels:3,background:'#332a33'}})
      body=Buffer.from(attachCard(await artwork.png().toBuffer(),
        request.target==='v2-png'?'chara':'ccv3',projection.text))
    }
    const filename='character-'+request.target.replace(/-(png|json)$/,'')+(png?'.png':'.json')
    const preview={ticket:randomUUID(),filename,character:fields.name,warnings:projection.warnings}
    this.cache(this.exports,owner,{preview,expires:this.now()+lifetime,body,type:png?'image/png':'application/json'})
    return preview
  }
  download(owner:string,input:unknown){
    const {ticket}=cardTicket.parse(input)
    const ready=this.staged(this.exports,owner,ticket)
    this.exports.delete(owner)
    return ready
  }
}

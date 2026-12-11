import {useState} from 'react'
import type {CardExportPreview,CardImportPreview,CardTarget,CharacterCard} from '@tavern/contracts'
import {api,downloadCard,previewCardFile} from './api.ts'
import {characterError} from './CharacterEditor.tsx'
import type {Translator} from './workspace.tsx'

function warning(code:string,t:Translator){
  if(code.startsWith('omit:'))return t('V2 omits the V3 field ','V2 omite o campo V3 ')+code.slice(5)+'.'
  const labels:Record<string,string>={
    'privacy-filtered':t('Known private fields or credential patterns were removed.','Campos privados conhecidos ou padrões de credenciais foram removidos.'),
    'imported-behavior-inactive':t('Instruction overrides, lorebook rules, macros and extensions stay inactive.','Instruções substitutas, regras do lorebook, macros e extensões ficam inativas.'),
    'v3-inert':t('V3-specific fields are preserved as metadata. Linked assets are never retrieved.','Campos específicos de V3 são preservados como metadados. Recursos vinculados não são carregados.'),
    'legacy-conflict':t('Values in the card data take precedence over conflicting legacy fields.','Os dados do cartão têm prioridade sobre campos legados conflitantes.'),
    'dual-card':t('Both PNG versions were detected. This preview uses the V3 payload.','As duas versões PNG foram detectadas. A prévia usa os dados V3.'),
    'dual-conflict':t('The PNG stores different V2 and V3 values. This preview uses V3.','O PNG contém valores V2 e V3 diferentes. A prévia usa V3.'),
    'ignored-fallback':t('The invalid V2 fallback was ignored in favor of valid V3.','O V2 inválido foi ignorado em favor do V3 válido.'),
    'explicit-v2-fallback':t('This preview uses the V2 fallback. The invalid V3 payload is discarded.','Esta prévia usa os dados V2. O conteúdo V3 inválido é descartado.'),
    'fields-normalized':t('Whitespace or duplicate tags were normalized.','Espaços ou etiquetas duplicadas foram normalizados.'),
    'normalized-image':t('The image is normalized and unrelated PNG metadata is removed.','A imagem é normalizada e metadados PNG não relacionados são removidos.'),
    'local-data-excluded':t('Private notes and application records are excluded. Review the public card text before sharing.','Notas privadas e registros do aplicativo são excluídos. Revise o texto público antes de compartilhar.'),
    'scripts-excluded':t('Recognized executable and script fields were omitted from the shared file.','Campos reconhecidos como scripts ou executáveis foram omitidos do arquivo compartilhado.'),
    'asset-descriptors-excluded':t('Local, embedded data and unsupported asset URLs were omitted.','URLs locais, dados incorporados e URLs de recursos incompatíveis foram omitidos.'),
    'asset-references-only':t('Asset descriptors are references. Their external or packaged files are not included.','Descritores de recursos são referências. Seus arquivos externos ou empacotados não estão incluídos.'),
    'images-omitted':t('Cover images and JSON avatar images are omitted by this format.','Imagens de capa e avatares em JSON são omitidos neste formato.'),
    'placeholder-image':t('This PNG uses a placeholder because the character has no avatar.','Este PNG usa uma imagem padrão porque o personagem não tem avatar.'),
    'kind-omitted':t('This format omits the native character kind.','Este formato omite o tipo nativo do personagem.'),
    'lore-v3-regex-default':t('V3 lore entries without a regex flag were exported with regex disabled.','Entradas V3 sem indicação de expressão regular foram exportadas com regex desativada.'),
    'lore-v2-string-id':t('String lore entry IDs are omitted for V2.','IDs textuais de entradas do lorebook são omitidos em V2.'),
    'lore-v2-regex':t('V2 drops the V3 regex flag. Entries requiring regex are exported disabled.','V2 omite a opção de regex V3. Entradas que exigem regex são exportadas desativadas.'),
    'lorebook-omitted':t('The embedded lorebook does not match the target schema and is omitted. Native JSON retains it.','O lorebook incorporado não corresponde ao formato de destino e é omitido. O JSON nativo o preserva.')
  }
  return labels[code]??code
}
const formatName=(value:CardImportPreview['format'],t:Translator)=>value==='native'?t('Obsidian Tavern JSON','JSON do Obsidian Tavern'):
  'Character Card '+value.toUpperCase()
const targets:CardTarget[]=['native','v2-json','v2-png','v3-json','v3-png']

function transferError(error:unknown,t:Translator){
  const code=error instanceof Error?error.message:''
  const descriptions:Record<string,string>={
    'card-json':t('Invalid JSON or UTF-8 encoding.','JSON ou codificação UTF-8 inválida.'),
    'card-json-duplicate':t('The JSON object contains an ambiguous duplicate key.','O objeto JSON contém uma chave duplicada ambígua.'),
    'card-json-key':t('The JSON object contains an unsafe key.','O objeto JSON contém uma chave insegura.'),
    'card-version':t('This card version is outside the verified import formats.','Esta versão está fora dos formatos de importação verificados.'),
    'card-format':t('Choose an Obsidian Tavern, V2 or V3 character card.','Escolha um cartão do Obsidian Tavern, V2 ou V3.'),
    'card-file-size':t('Choose a file of at most 20 MiB.','Escolha um arquivo de até 20 MiB.'),
    'card-json-size':t('Card JSON exceeds 256 KiB.','O JSON do cartão excede 256 KiB.'),
    'card-json-complexity':t('Card JSON exceeds the nesting or field limit.','O JSON excede o limite de aninhamento ou campos.'),
    'card-stage-expired':t('The preview expired. Prepare it again.','A prévia expirou. Prepare-a novamente.'),
    'card-base64':t('The PNG card payload is not valid Base64.','Os dados do cartão PNG não são Base64 válido.'),
    'card-animation':t('Animated PNG cards are outside the supported format.','Cartões PNG animados estão fora do formato compatível.'),
    'card-png-duplicate':t('The PNG has duplicate card metadata.','O PNG tem metadados de cartão duplicados.'),
    'card-png-missing':t('The PNG has no supported character card chunk.','O PNG não tem dados de cartão compatíveis.'),
    'card-v2-recovery':t('The preferred V3 payload is invalid. You may explicitly preview the valid V2 fallback.','Os dados V3 preferidos são inválidos. Você pode abrir explicitamente a prévia da versão V2 válida.'),
    'card-shape':t('A required field is missing or has the wrong type.','Um campo obrigatório está ausente ou tem o tipo incorreto.'),
    'card-lorebook':t('The embedded lorebook does not match the declared card format.','O lorebook incorporado não corresponde ao formato declarado.'),
    'card-target-mismatch':t('Choose a matching character from this preview.','Escolha um personagem correspondente desta prévia.'),
    'invalid-request':t('The card has unsupported fields or exceeds the editor limits.','O cartão tem campos incompatíveis ou excede os limites do editor.')
  }
  if(descriptions[code])return descriptions[code]
  if(code.startsWith('card-png'))return t('Invalid PNG chunks, checksum or metadata.','Segmentos, soma de verificação ou metadados PNG inválidos.')
  return characterError(error,t)
}

export function CardTransferPanel({character,t,onBack,onImported}:{
  character?:CharacterCard|undefined;t:Translator;onBack:()=>void
  onImported:(archived:boolean)=>Promise<void>
}){
  const [file,setFile]=useState<File>()
  const [imported,setImported]=useState<CardImportPreview>()
  const [exported,setExported]=useState<CardExportPreview>()
  const [target,setTarget]=useState<CardTarget>('v2-json')
  const [choice,setChoice]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [recover,setRecover]=useState(false)
  const [success,setSuccess]=useState('')
  const [details,setDetails]=useState('')
  async function work(fn:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('');setRecover(false)
    try{await fn()}catch(error){
      setError(transferError(error,t))
      if(error instanceof Error&&error.message==='card-v2-recovery')setRecover(true)
    }finally{setBusy(false)}
  }
  function abandon(ticket?:string){
    if(ticket)void api('cards/cancel',{ticket}).catch(()=>{})
  }
  function preview(selected:File,useFallback=false){
    abandon(imported?.ticket)
    setFile(selected);setImported(undefined);setChoice('');setSuccess('');setDetails('')
    void work(async()=>{
      if(selected.size>20*1024*1024)throw Error('card-file-size')
      const result=await previewCardFile(selected,useFallback)
      setImported(result)
      if(!result.duplicates.length)setChoice('new')
    })
  }
  function confirm(){
    if(!imported||!choice)return
    const match=imported.duplicates.find(item=>item.id===choice)
    void work(async()=>{
      const result=await api<{name:string;revision:number;archived:boolean}>('cards/import/confirm',{
        ticket:imported.ticket,...(match?{mode:'revision',id:match.id,expectedRevision:match.revision}:{mode:'new'})
      })
      await onImported(result.archived)
      setImported(undefined);setSuccess(t('Import complete','Importação concluída'))
      setDetails(result.name+' · '+t('Revision','Revisão')+' '+result.revision)
    })
  }
  function exportPreview(){
    if(!character)return
    setExported(undefined);setSuccess('')
    void work(async()=>setExported(await api<CardExportPreview>('cards/export/preview',{
      id:character.id,revision:character.revision,target
    })))
  }
  function confirmDownload(){
    if(!exported)return
    void work(async()=>{
      const file=await downloadCard(exported.ticket)
      const url=URL.createObjectURL(file)
      const link=document.createElement('a')
      link.href=url;link.download=exported.filename
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
      setSuccess(t('Download started','Download iniciado'));setExported(undefined)
    })
  }
  function warnings(list:string[]){
    return <section className="panel transferWarnings" aria-label={t('Compatibility warnings','Avisos de compatibilidade')}>
      <h3>{t('Compatibility warnings','Avisos de compatibilidade')}</h3>
      <ul>{list.map(code=><li key={code}>{warning(code,t)}</li>)}</ul>
    </section>
  }

  return <div className="cardTransfer">
    <div className="characterHeading">
      <div><h2>{character?t('Export character card','Exportar cartão de personagem'):t('Import character card','Importar cartão de personagem')}</h2>
        <p>{character?character.name:t('Review a local card before adding it to the library.','Revise um cartão local antes de adicioná-lo à biblioteca.')}</p></div>
      <button className="outline" disabled={busy} onClick={()=>{
        abandon(imported?.ticket);abandon(exported?.ticket);onBack()
      }}>{t('Back to library','Voltar à biblioteca')}</button>
    </div>
    {error&&<p className="notice" role="alert">{error}</p>}
    {success&&<section className="panel transferSuccess" role="status"><h3>{success}</h3>{details&&<p>{details}</p>}</section>}
    {character?<section className="panel transferInput">
      <label className="editorField">{t('Export format','Formato de exportação')}<select aria-label={t('Export format','Formato de exportação')}
        value={target} disabled={busy} onChange={event=>{
          abandon(exported?.ticket);setTarget(event.target.value as CardTarget);setExported(undefined);setSuccess('');setError('')
        }}>
        {targets.map(value=><option key={value} value={value}>{value==='native'?formatName('native',t):'Character Card '+value.replace('-', ' ').toUpperCase()}</option>)}
      </select></label>
      <button className="outline" disabled={busy} onClick={exportPreview}>{t('Review export','Revisar exportação')}</button>
    </section>:<section className="panel transferInput">
      <label className="editorField">{t('Select card file','Selecionar arquivo do cartão')}
        <input type="file" accept=".json,.png,application/json,image/png" disabled={busy} onChange={event=>{
          const selected=event.currentTarget.files?.[0]
          event.currentTarget.value=''
          if(selected)preview(selected)
        }}/>
      </label>
      {file&&<p className="transferFilename">{file.name}</p>}
      {recover&&file&&<button className="outline" disabled={busy} onClick={()=>preview(file,true)}>{t('Preview V2 fallback','Visualizar versão V2 alternativa')}</button>}
    </section>}
    {busy&&!success&&<p className="transferProgress" role="status">{t('Preparing card…','Preparando cartão…')}</p>}
    {imported&&<>
      <section className="panel transferPreview" aria-label={t('Import preview','Prévia da importação')}>
        {imported.image&&<img src={'/api/cards/import/image/'+imported.ticket} alt=""/>}
        <div><p className="eyebrow">{formatName(imported.format,t)} · {imported.container.toUpperCase()}</p>
          <h3>{imported.name}</h3>
          {imported.description&&<p className="cardDescription">{imported.description}</p>}
          <p>{imported.greetings} {t('alternate greetings','saudações alternativas')} · {imported.loreEntries} {t('lorebook entries','entradas no lorebook')}</p>
          {!!imported.tags.length&&<ul className="characterTags">{imported.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>}
        </div>
      </section>
      {warnings(imported.warnings)}
      <section className="panel transferDecision">
        <h3>{imported.duplicates.length?t('Possible duplicates','Possíveis duplicatas'):t('Confirm import','Confirmar importação')}</h3>
        {imported.duplicates.length>0&&<fieldset>
          <legend>{t('Choose how to import','Escolha como importar')}</legend>
          <label><input type="radio" name="card-import-choice" checked={choice==='new'} onChange={()=>setChoice('new')}/>
            {t('Import as new character','Importar como novo personagem')}</label>
          {imported.duplicates.map(item=><label key={item.id}>
            <input type="radio" name="card-import-choice" checked={choice===item.id} onChange={()=>setChoice(item.id)}/>
            <span>{t('Update as revision','Atualizar como revisão')} · {item.name}
              <small>{item.match==='same-file'?t('Same source file','Mesmo arquivo de origem'):t('Matching name','Nome correspondente')}{item.archived?' · '+t('Archived','Arquivado'):''}</small>
            </span>
          </label>)}
          <p>{t('Updating adds a revision. Earlier revisions and pinned sessions are preserved.','A atualização adiciona uma revisão. Revisões anteriores e sessões fixadas são preservadas.')}</p>
        </fieldset>}
        <button className="primary" disabled={busy||!choice} onClick={confirm}>{t('Confirm import','Confirmar importação')}</button>
      </section>
    </>}
    {exported&&<>{warnings(exported.warnings)}
      <button className="primary" disabled={busy} onClick={confirmDownload}>{t('Download card','Baixar cartão')}</button></>}
  </div>
}

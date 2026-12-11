import type {OmpContinuation} from '@tavern/contracts/omp'
import type {Translator} from './workspace.tsx'

type Wording=[string,string]
const trackerNames:readonly Wording[]=[
  ['World State','Estado do mundo'],['Internal States','Estados internos'],['Relationships','Relações'],
  ['Character Status','Estado dos personagens'],['Inventory','Inventário'],['Quest Log','Registro de missões'],
  ['Combat','Combate'],['Skills','Habilidades'],['Reputation','Reputação'],['Economy','Economia'],
  ['Timeline','Linha do tempo'],['Party','Grupo'],['Continuity','Continuidade'],['Factions','Facções'],
  ['NPC Status','Estado dos NPCs'],['Event Log','Registro de eventos']
]
const diegeticNames:readonly Wording[]=[
  ['Quest Notice','Aviso de missão'],['Letter','Carta'],['Chat Message','Mensagem'],['Terminal','Terminal'],
  ['Newspaper','Jornal'],['Poster','Cartaz'],['Shop Listing','Lista da loja'],['Journal','Diário'],
  ['Report','Relatório'],['Broadcast','Transmissão'],['Book Excerpt','Trecho de livro'],
  ['In-world System Window','Janela do sistema'],['Identity Card','Identidade'],['Schedule','Agenda'],
  ['Notification','Notificação'],['Contract','Contrato'],['Group Chat','Conversa em grupo']
]
export const trackerIds=trackerNames.map((_,index)=>'obs-T'+String(index+1).padStart(2,'0'))
export function schemaName(id:string,t:Translator){
  const name=(id.startsWith('obs-T')?trackerNames:diegeticNames)[Number(id.slice(-2))-1]
  return name?t(...name):id
}
const fields:Record<string,string>={
  Date:'Data',Time:'Hora',Location:'Local',Weather:'Clima',Atmosphere:'Atmosfera',Present:'Presentes',
  Name:'Nome',Emotion:'Emoção',Thought:'Pensamento',Intention:'Intenção',Concern:'Preocupação',
  From:'De',To:'Para',Affinity:'Afinidade',Trust:'Confiança',AffinityChange:'Variação de afinidade',TrustChange:'Variação de confiança',
  Bond:'Vínculo',Dynamic:'Dinâmica',Reason:'Motivo',Role:'Papel',Rank:'Classe',Level:'Nível',Condition:'Condição',
  HP:'PV',MP:'PM',Stamina:'Vigor',XP:'XP',Owner:'Dono',Item:'Item',Quantity:'Quantidade',Notes:'Notas',
  Category:'Categoria',Rarity:'Raridade',Title:'Título',State:'Estado',Objective:'Objetivo',Progress:'Progresso',Reward:'Recompensa',
  Round:'Rodada',Initiative:'Iniciativa',Threat:'Ameaça',Position:'Posição',Outcome:'Resultado',Effect:'Efeito',
  Faction:'Facção',Standing:'Posição',Change:'Variação',Currency:'Moeda',Balance:'Saldo',Event:'Evento',When:'Quando',
  Consequence:'Consequência',Fact:'Fato',Source:'Fonte',Relevance:'Relevância',Influence:'Influência',Development:'Desdobramento',
  Activity:'Atividade',Availability:'Disponibilidade',Type:'Tipo',Description:'Descrição',Status:'Situação',
  Issuer:'Emissor',Subject:'Assunto',Body:'Texto',Signature:'Assinatura',Device:'Dispositivo',Command:'Comando',Output:'Saída',
  Publication:'Publicação',Headline:'Manchete',Shop:'Loja',Price:'Preço',Stock:'Estoque',Author:'Autoria',Entry:'Entrada',
  Recipient:'Destinatário',Findings:'Constatações',Channel:'Canal',Speaker:'Locutor',Message:'Mensagem',Section:'Seção',
  Excerpt:'Trecho',Options:'Opções',Entries:'Entradas',Parties:'Partes',Terms:'Termos',Compensation:'Compensação',
  Participants:'Participantes',Messages:'Mensagens'
}
export function fieldName(name:string,t:Translator){return t(name,fields[name]??name)}
const diagnostics:Record<string,Wording>={
  'missing-close':['Closing delimiter is missing','Falta o delimitador de fechamento'],
  'unexpected-close':['Unexpected closing delimiter','Delimitador de fechamento inesperado'],
  'malformed-tag':['Invalid delimiter line','Linha do delimitador inválida'],
  'partial-tag':['Tag was cut off','Etiqueta interrompida'],
  'partial-field':['Field was cut off','Campo interrompido'],
  'unexpected-nesting':['Block appears outside its required wrapper','Bloco fora do contêiner obrigatório'],
  'duplicate-wrapper':['Block or wrapper occurs more than once','Bloco ou contêiner duplicado'],
  'duplicate-singleton':['Tracker uses a repeated singleton or mixed empty form','Rastreador com bloco único repetido ou forma vazia misturada'],
  'duplicate-record':['Repeated tracker identity','Identidade repetida no rastreador'],
  'missing-field':['Required field is missing','Campo obrigatório ausente'],
  'unexpected-field':['Unexpected field','Campo inesperado'],
  'field-order':['Field is out of order','Campo fora de ordem'],
  'invalid-value':['Field value does not match the schema','Valor do campo incompatível com o esquema'],
  'internal-shape':['Expected individual minds or a single State field','Esperava pensamentos individuais ou um único campo Estado'],
  'disabled-category':['Tracker is disabled in this reply’s contract','Rastreador desativado no contrato desta resposta'],
  'disabled-interface':['Interface is disabled in this reply’s contract','Interface desativada no contrato desta resposta'],
  'tracker-order':['Tracker category is out of order','Categoria de rastreador fora de ordem'],
  'missing-nexus':['Required Nexus is missing','Nexus obrigatório ausente'],
  'missing-category':['Required tracker category is missing','Categoria obrigatória de rastreador ausente'],
  'unexpected-nexus':['No Nexus categories are active','Nenhuma categoria do Nexus ativa'],
  'missing-opening':['Required opening World State is missing','Estado inicial do mundo obrigatório ausente'],
  'missing-world-end':['Required closing World State is missing','Estado final do mundo obrigatório ausente'],
  'world-placement':['World State is out of position','Estado do mundo fora de posição'],
  'unsupported-interface':['Unrecognized OMP structure','Estrutura OMP desconhecida'],
  'after-terminal':['Content follows the terminal block','Há conteúdo após o bloco final'],
  'incomplete-output':['Structured output is incomplete','Saída estruturada incompleta'],
  'input-limit':['Response exceeds the parser size limit','Resposta excede o limite do analisador'],
  'record-limit':['Too many structured records','Registros estruturados em excesso'],
  'nesting-limit':['Structures are nested too deeply','Aninhamento excessivo de estruturas'],
  'field-limit':['Field exceeds the parser length limit','Campo excede o limite do analisador']
}
export function diagnosticName(code:string,t:Translator){return diagnostics[code]?t(...diagnostics[code]!):code}
export function continueNote(value:OmpContinuation|undefined,t:Translator){
  if(value==='structurally-complete')return t('Structured footer is complete. Send a new turn to advance the scene.',
    'O rodapé estruturado está completo. Envie um novo turno para avançar a cena.')
  if(value==='ambiguous')return t('The cutoff is ambiguous or the reply uses a different contract. Regenerate or choose an alternative.',
    'O ponto de corte é ambíguo ou a resposta usa outro contrato. Regenere ou escolha uma alternativa.')
  const labels:Partial<Record<OmpContinuation,Wording>>={
    'partial-field':['Resume inside the unfinished field.','Retome dentro do campo incompleto.'],
    'partial-tag':['Resume inside the unfinished delimiter.','Retome dentro do delimitador incompleto.'],
    'open-record':['Resume the open record.','Retome o registro aberto.'],
    'open-nexus':['Resume the open Nexus.','Retome o Nexus aberto.'],
    'missing-footer':['Complete the remaining footer.','Complete o rodapé restante.'],
    'interrupted-narrative':['Resume from the narrative cutoff.','Retome do ponto onde a narrativa parou.']
  }
  return value&&labels[value]?t(...labels[value]!):undefined
}

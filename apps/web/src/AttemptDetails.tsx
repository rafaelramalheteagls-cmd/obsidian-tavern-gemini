import type {AttemptTransport} from '@tavern/contracts'
import type {NexusEvidence} from '@tavern/contracts/omp'
import type {Translator} from './workspace.tsx'

export function nexusMessage(value:NexusEvidence,t:Translator){
  const names:Record<NexusEvidence,[string,string]>={
    'not-required':['No Nexus required','Nexus não obrigatório'],
    absent:['No Nexus in the response. Its requirement depends on scene intent.','A resposta não contém Nexus. A exigência depende da intenção da cena.'],
    'missing-required':['Complete response is missing a required Nexus.','A resposta completa não contém o Nexus obrigatório.'],
    unrecognized:['Nexus-like markup is outside the recognized format.','A marcação semelhante a Nexus está fora do formato reconhecido.'],
    malformed:['Nexus markup is present and structurally incomplete or malformed.','A marcação Nexus está presente e estruturalmente incompleta ou inválida.'],
    recognized:['Nexus recognized','Nexus reconhecido'],
    'interrupted-before-nexus':['Output ended before a Nexus was received.','A saída terminou antes do recebimento do Nexus.']
  }
  return t(...names[value])
}

export function attemptExplanation(status:string,t:Translator,httpStatus?:number|null){
  const messages:Record<string,[string,string]>={
    'invalid-request':['Provider rejected the request. Check the model, message roles and generation parameters.',
      'O provedor recusou a solicitação. Confira modelo, papéis das mensagens e parâmetros de geração.'],
    unprocessable:['Provider could not process the request. Check supported parameters and the response limit.',
      'O provedor não conseguiu processar a solicitação. Confira os parâmetros aceitos e o limite de resposta.'],
    permission:['Provider denied access. Check the saved API key and model permissions.','O provedor negou acesso. Confira a chave e as permissões do modelo.'],
    'rate-limit':['Provider rate limit reached. Wait before starting another request.','Limite do provedor atingido. Aguarde antes de iniciar outra solicitação.'],
    quota:['Provider reported exhausted quota. Review the account allowance.','O provedor informou cota esgotada. Confira o limite da conta.'],
    upstream:['Provider error. Check the endpoint or try a new request later.','Erro do provedor. Confira o endpoint ou tente outra solicitação mais tarde.'],
    timeout:['Request timed out. Check the stage below and review the connection timeout.','A solicitação expirou. Confira a etapa abaixo e o tempo limite da conexão.'],
    interrupted:['The response ended without the configured completion evidence.','A resposta terminou sem a evidência de conclusão configurada.'],
    length:['The provider reported its output limit. Inspect any retained partial response.','O provedor informou que atingiu o limite de saída. Inspecione a resposta parcial, se disponível.'],
    limit:['Tavern stopped reading because the response exceeded a local size limit.','O Tavern interrompeu a leitura porque a resposta excedeu um limite local de tamanho.'],
    'tracker-completion-invalid':['The tracker response did not validate. The original reply is still selected.','Os rastreadores não passaram na validação. A resposta original permanece selecionada.'],
    empty:['The provider returned no visible response.','O provedor não retornou uma resposta visível.'],
    'reasoning-only':['No visible narrative received.','Nenhuma narrativa visível recebida.'],
    'unsafe-response':['The response was suppressed by the credential protection filter.','A resposta foi suprimida pelo filtro de proteção da credencial.'],
    protocol:['The provider response could not be read in the selected format.','A resposta do provedor não pôde ser lida no formato selecionado.'],
    'content-filter':['The provider ended the response with its content filter.','O provedor encerrou a resposta com seu filtro de conteúdo.'],
    'unexpected-tool':['The provider attempted a tool response. Check the selected model and settings.','O provedor tentou responder com uma ferramenta. Confira o modelo e as configurações.'],
    'unknown-finish':['The provider returned an unsupported finish reason.','O provedor retornou um motivo de conclusão incompatível.'],
    dns:['The provider address could not be resolved.','Não foi possível resolver o endereço do provedor.'],
    tls:['TLS verification failed. Check the saved provider URL.','A verificação TLS falhou. Confira a URL salva do provedor.'],
    network:['The network connection failed.','A conexão de rede falhou.'],
    redirect:['The provider redirected the request. Check the saved base URL.','O provedor redirecionou a solicitação. Confira a URL base salva.']
  }
  const message=messages[status]
  return message?t(...message)+(httpStatus&&httpStatus>=400?' · HTTP '+httpStatus:''):undefined
}

export function AttemptDetails({transport,t}:{transport:AttemptTransport;t:Translator}){
  const unknown=t('Unavailable','Indisponível')
  const yesNo=(value:boolean|undefined)=>value===undefined?unknown:value?t('Yes','Sim'):t('No','Não')
  const stage={preflight:t('Before dispatch','Antes do envio'),dns:'DNS',connect:t('TCP or TLS connection','Conexão TCP ou TLS'),
    headers:t('Waiting for response headers','Aguardando cabeçalhos da resposta'),body:t('Reading response body','Lendo corpo da resposta')}
  const rows=[
    [t('HTTP status','Estado HTTP'),transport.httpStatus??unknown],
    [t('Duration','Duração'),transport.elapsedMs+' ms'],
    [t('Streaming','Transmissão'),yesNo(transport.streaming)],
    [t('Transport attempts','Tentativas de transporte'),transport.attempts??unknown],
    [t('Termination evidence','Evidência de conclusão'),transport.termination??unknown],
    [t('Finish reason','Motivo de conclusão'),transport.finishReason??unknown],
    [t('Transport complete','Transporte completo'),yesNo(transport.completed)],
    [t('Visible response','Resposta visível'),yesNo(transport.visible)],
    [t('Reasoning signal','Sinal de raciocínio'),yesNo(transport.reasoning)],
    [t('Partial available','Parcial disponível'),yesNo(transport.partial)],
    [t('Compilation fingerprint','Impressão digital da compilação'),transport.compilationFingerprint??unknown],
    [t('Canonical messages fingerprint','Impressão digital das mensagens canônicas'),transport.canonicalFingerprint??unknown],
    [t('Projected request fingerprint','Impressão digital da solicitação projetada'),transport.requestFingerprint??unknown]
  ]
  if(transport.returnedModel)rows.push([t('Provider-reported model','Modelo informado pelo provedor'),transport.returnedModel])
  if(transport.responseLimit){
    const limits={ 'body-bytes':t('Response size in bytes','Tamanho da resposta em bytes'),
      'sse-frame':t('SSE frame size','Tamanho do quadro SSE'), 'sse-events':t('SSE event count','Número de eventos SSE'),
      'content-length':t('Accumulated choice content','Conteúdo acumulado da resposta') }
    rows.push([t('Local response limit','Limite local de resposta'),limits[transport.responseLimit]])
  }
  if(transport.status==='timeout')rows.splice(2,0,[t('Timeout stage','Etapa do tempo limite'),transport.timeoutStage?stage[transport.timeoutStage]:unknown])
  return <>
    {attemptExplanation(transport.status,t,transport.httpStatus)&&<p>{attemptExplanation(transport.status,t,transport.httpStatus)}</p>}
    <dl className="attemptFacts">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {transport.settings&&<details><summary>{t('Dispatched generation settings','Configurações de geração enviadas')}</summary>
      <dl className="attemptFacts">{Object.entries(transport.settings).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>
    </details>}
    {transport.nexus&&<p>{nexusMessage(transport.nexus,t)}</p>}
  </>
}

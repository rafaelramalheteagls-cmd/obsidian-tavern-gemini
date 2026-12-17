# Terceira Revisão Independente de Segurança e Arquitetura — `OBS-014.3B.3C`

**Autor:** Arquitetura de Software e Revisão Técnica Independente  
**Data:** 2026-12-17  
**Artefatos Auditados:** `docs/hydrogen-review-20261217/b3c/*` (commit reportado `b984fb72fd154e576d113fb5284bff8e6355a066`, árvore `ab57b8a746571c610527584796fef4ae7b7b5f82`), confrontados com `HYDROGEN_ARCHITECTURE_REVIEW.md`, `HYDROGEN_IMPLEMENTATION_REVIEW.md` e `OBS-014.3B.3C.md`.  
**Escopo:** Revisão consultiva independente somente-leitura. Nenhum código-fonte da aplicação ou configuração do repositório principal foi modificado.

---

## Classificação Epistêmica das Evidências

Para rigor de auditoria, cada afirmação neste documento distingue explicitamente sua base:

- **[ANÁLISE ESTÁTICA]**: Verificado diretamente por leitura linha a linha dos arquivos em `docs/hydrogen-review-20261217/b3c/`.
- **[EVIDÊNCIA EXPERIMENTAL]**: Reportado no relatório da execução `OBS-014.3B.3C` (`OBS-014.3B.3C-report.md`, `semantic.test.ts`, `semantic.spec.ts` — 535 testes Vitest, 108 Playwright, 16 capturas).
- **[DOCUMENTAÇÃO EXTERNA]**: Baseado no comportamento documentado da arquitetura de rede/segurança do Windows 11 (Win32 AppContainer, WFP, ETW, `Dnscache`/ALPC, Windows Sandbox) e arquitetura multi-processo do Chromium.
- **[HIPÓTESE NÃO VERIFICADA]**: Inferência técnica ainda não testada empiricamente neste ambiente Windows 11 específico (por exemplo, interação exata de aninhamento entre AppContainer externo e o sandbox multi-processo do Chromium 159 sem isenção de loopback).

---

## Objetivo 1 — Revisão das Correções (`B.3B` → `B.3C`)

| Recomendação Anterior (`HYDROGEN_IMPLEMENTATION_REVIEW.md`) | Estado Atual (`B.3C`) | Evidência Concreta (`b3c/`) | Diagnóstico Objetivo |
| :--- | :--- | :--- | :--- |
| **1. Expiração e cancelamento granular** (remover `invalidate()` dos timers por job/cache) | **Resolvida** | `controller.ts:78` (`this.cancel(job)`), `86-93`, `94-100`, `122` (`this.evict(job.key)`); `semantic.test.ts:147-184`. | **[ANÁLISE ESTÁTICA + EVIDÊNCIA EXPERIMENTAL]** A expiração de um job ou entrada de cache agora cancela/expulsa apenas o item afetado e drena a fila via `pump()`. Persistem ressalvas de retenção de cache na revogação individual (ver Objetivo 2.3). |
| **2. Cache LRU real e chave compacta** (corrigir FIFO e desacoplar `Snapshot` da chave) | **Parcialmente resolvida** | `controller.ts:135-139` (reinsere no hit) e `118-120` (evicção por 32 entradas / 1 MiB); `semantic.test.ts:186-203`. **Porém** `controller.ts:19` mantém `identity(s)` com `JSON.stringify(s)` inteiro. | **[ANÁLISE ESTÁTICA + EVIDÊNCIA EXPERIMENTAL]** A ordem de substituição agora é LRU real dentro de um mesmo `Snapshot`. Contudo, `identity(s)` ainda serializa `expires`, `revision`, `theme`, `source` e `display.text` completos, impedindo reaproveitamento entre revisões/swipes ou renovação de `expires` e duplicando memória nas chaves. |
| **3. Fila prioritária e fim da inanição silenciosa da 13ª linha** | **Parcialmente resolvida** | `controller.ts:65-85`: duas filas (`'visible'` / `'overscan'`), capacidade aumentada para 64 e deslocamento de `'overscan'` por `'visible'` (`71-74`). **Porém** linha `75` lança `RangeError` síncrono ao atingir 64 sem `'overscan'` disponível. | **[ANÁLISE ESTÁTICA]** Resolveu o teto de 12 linhas e a priorização de itens visíveis, mas introduziu uma exceção síncrona (`RangeError`) que derruba o chamador React ao atingir 64 itens visíveis — ou até em uma 65ª assinatura `'overscan'`. |
| **4. Revogação de autoridade e retorno de aba (`visibilitychange`)** | **Parcialmente resolvida** | `controller.ts:34-44` agora distingue `document.hidden`: suspende e limpa trabalho no hide preservando `this.jobs`, e re-enfileira com `fresh()` ao retornar; `151-154` verificam `this.worker !== worker`. | **[ANÁLISE ESTÁTICA + EVIDÊNCIA EXPERIMENTAL]** Corrigiu a destruição definitiva ao retornar à aba e protegeu contra callbacks de um Worker já substituído. Porém, `cancel(job)` / `fresh(job)` na revogação individual ainda não removem a entrada associada no `this.cache`. |
| **5. Preservação do conteúdo narrativo e ilhas válidas (fim da degradação atômica global)** | **Parcialmente resolvida** | `model.ts:16` (`kind: 'literal'`), `parse.ts:76-85`, `Panels.tsx:83`; `semantic.test.ts:137-145`; `semantic.spec.ts:176-181`. | **[ANÁLISE ESTÁTICA + EVIDÊNCIA EXPERIMENTAL]** Isolou perdas apenas quando a linha inteira casa estritamente com `/^<(div\|p\|section\|article\|meter\|progress)(?: +[a-z-]+="[^"<>]*")*>[^<>]*<\/\1> *$/i` (`parse.ts:80`). Qualquer bloco multilinha rejeitado, tag fora dessas 6 (`<span>`, `<table>`, `<details>`, `<script>`, `<style>`) ou atributo com aspas simples ainda derruba **toda a mensagem** para `<pre>`. |
| **6. Proteção de Markdown (indentação 4 espaços, cercas em listas/citações, marcadores de RP)** | **Parcialmente resolvida** | `model.ts:112-118` (`replace(/^ {0,3}/,'')`, listas/blockquotes em `content`), `parse.ts:65` (`<(texto\|action\|thought\|fala\|pensamento)>`); `semantic.test.ts:138, 205-208`. | **[ANÁLISE ESTÁTICA + EVIDÊNCIA EXPERIMENTAL]** Blocos indentados (`4 espaços` / `\t`), `> \`\`\`` e `- \`\`\`` passaram a ser protegidos. Porém, `parse.ts:65` protege apenas 5 palavras fixas sem atributos e sem HTML interno; marcadores comuns como `<system>`, `<ooc>`, `<char>`, `<narration>` ou `<thought>` com atributos continuam disparando o parser e derrubando mensagens normais de RP para `<pre>`. Além disso, `parse.ts:69` ainda rejeita ` ``` ` dentro de `<pre>` de um painel HTML válido. |
| **7. Altura natural dos painéis e remoção do chrome fixo em Shadow DOM** | **Resolvida** *(com ressalva estética)* | `Panels.tsx:66-67` (botão `Expand/Collapse` apenas para `frame`), remoção do `max-height: 22rem` em `panels.css`, `useLayoutEffect` pós-colapso (`Panels.tsx:51-58`); `semantic.spec.ts:118-171`. | **[ANÁLISE ESTÁTICA + EVIDÊNCIA EXPERIMENTAL]** Shadow DOM agora cresce naturalmente (`scrollHeight <= clientHeight`) e o foco/scroll ao recolher `frame` foi corrigido. Resta apenas o envelope visual `<section class="semanticPanel">` em volta até de micro-ilhas (`<meter>`), que pode ser tornado mais discreto na integração. |
| **8. Contenção interna `:host` na `ShadowRoot` e comportamento dos dois adaptadores** | **Pendente (para B.4)** *(mantida contenção externa)* | `Panels.tsx:31-35` e `panels.css:7-10`: comentário mantido (*"The containing box is outside the shadow host. No author sheet is installed"*). | **[ANÁLISE ESTÁTICA]** Adequado ao escopo sem CSS de autor da `B.3C` (`iframe` permanece com `sandbox=""`, `no-referrer`, CSP `default-src 'none'`), mas continua obrigatório instalar `:host { all: initial; contain: layout paint style; transform: translateZ(0); }` dentro da `ShadowRoot` antes da entrada de CSS de autor (`B.4`). |

---

## Objetivo 2 — Revisão Independente de Segurança (`controller.ts`, `parse.ts`, `model.ts`, `Panels.tsx`)

### 2.1 Análise dos 3 Pontos Levantados pelo Coordenador

#### Ponto 1: Construção da chave de identidade antes da validação do tamanho da entrada
- **Classificação:** **Defeito Confirmado de Amplificação de Memória / DoS (Severidade: Alta)** — **[ANÁLISE ESTÁTICA]**.
- **Evidência no código:**
  - `controller.ts:69`: extrai `source = s.display.kind === 'original' ? s.source : s.display.text`.
  - `controller.ts:77`: cria `job` invocando `identity(s)` → `JSON.stringify(['parse5@7.1.2', 'semantic-1', s])` (`controller.ts:19`).
  - `controller.ts:141`: a verificação `if (source.length > limits.input || bytes(source) > limits.input) return this.finish(job, 'limit')` ocorre **somente dentro de `pump()`**, após `select()` já ter alocado a string inteira em `job.key` e `job.source`.
  - Agravante em `controller.ts:104`: `fresh(job)` executa `identity(s) === job.key` **em toda entrada no `pump()` e em todo `finish()`** — re-serializando `s` completo repetidas vezes.
- **Reprodução possível:** Subscrever 10 snapshots válidos com `source` de 5 MB (ou `display.kind === 'regex'` com `source` + `text` = 10 MB) aciona `JSON.stringify` de ~10 MB em `select()`, novamente em `pump()` (`fresh`) e novamente em `finish()` (`fresh`) — centenas de MB de alocação transitória na thread principal antes da checagem de 32 KiB, além de reter `job.key` (10 MB) dentro de `this.jobs` durante toda a vida da inscrição mesmo após o resultado ser `'limit'`.
- **Teste recomendado:** Medir chamadas de `JSON.stringify` / tamanho da chave armazenada para `source = 'x'.repeat(2_000_000)` garantindo retorno `'limit'` sem reter `source` duplicado em `job.key` e com orçamento máximo pré-chaveamento.
- **Correção:** Verificar `source.length > limits.input || bytes(source) > limits.input` em `select()` antes de qualquer serialização de chave (retornando fallback `'limit'` direto ou chave curta limitada), e substituir `JSON.stringify(s)` por comparação direta de campos de autoridade em `fresh()` + digest curto (`SHA-256`) do texto para indexação de cache.

#### Ponto 2: `RangeError` ao atingir 64 inscrições sem `overscan` disponível
- **Classificação:** **Defeito Confirmado de Disponibilidade e Reentrância (Severidade: Alta)** — **[ANÁLISE ESTÁTICA]**.
- **Evidência no código (`controller.ts:71-75`):**
  ```ts
  if(this.jobs.size>=64&&priority==='visible'){
    const extra=[...this.jobs].find(j=>j.priority==='overscan')
    if(extra)this.cancel(extra)
  }
  if(this.jobs.size>=64){publish(null);throw new RangeError('Projection capacity exceeded')}
  ```
- **Três falhas concretas nessa lógica:**
  1. **Queda da UI com >64 itens visíveis:** Se um feed ou tela ampla mantiver 64 linhas `'visible'` inscritas, a 65ª chamada `select()` lança `RangeError` não tratado. Em efeitos React (`useEffect`/`useLayoutEffect`), isso derruba toda a árvore da interface de chat se não houver tratamento por item.
  2. **`'overscan'` também explode:** Se existirem 64 linhas `'visible'` e uma 65ª linha fora da tela tentar se inscrever com `priority = 'overscan'`, a linha `71` é falsa e a linha `75` **lança `RangeError` mesmo para um item de pré-carregamento em background!** (O teste `semantic.test.ts:210-222` testou 64 `'overscan'` + 1 `'visible'`, mas **não** testou 64 `'visible'` + 1 `'overscan'` nem 65 `'visible'`).
  3. **Reentrância síncrona perigosa na linha `73`:** `this.cancel(extra)` dispara `extra.publish(null)` **e `this.pump()`** sincronamente **no meio de `select()`**, antes de `this.jobs.add(job)` (`l.79`). Se o callback `publish(null)` ou um cache hit dentro de `pump()` acionar outro `select()` ou cancelar outra row, `this.jobs` e `this.pending` sofrem mutação concorrente no meio da inserção.
- **Teste recomendado:** (a) 64 `'visible'` + 1 `'overscan'` (não deve lançar exceção); (b) 64 `'visible'` + 1 `'visible'` (política explícita sem crash da UI); (c) `extra.publish` reentrando em `select()` durante deslocamento de capacidade.

#### Ponto 3: Retenção e reutilização de entradas de cache após revogação individual
- **Classificação:** **Vulnerabilidade Confirmada de Retenção Pós-Revogação + Risco de Reaproveitamento Sob Estado Re-selecionado (Severidade: Média-Alta)** — **[ANÁLISE ESTÁTICA]**.
- **Evidência no código:**
  - `clearWork()` (`controller.ts:50-51`) limpa `this.cache` apenas em `visibilitychange` (`hidden=true`) e `invalidate()` (abort global).
  - Na **revogação individual** — seja pelo caller (`exit()` -> `cancel(job)` em `l.84-93`) ou por falha em `fresh(job)` (`l.106`: `this.cancel(job)` quando `accepted=false`, `html=false`, `omp=true`, `validated=false`, `epoch` mudou ou `expires` venceu) — **`this.evict(job.key)` NÃO é chamado!**
- **Impacto concreto:**
  1. **Retenção em memória após revogação de consentimento/permissão:** Mesmo depois que o usuário desativa HTML (`html: false`) ou revoga uma mensagem (`accepted: false` / exclusão), o `Part[]` completo (até 64 KiB por entrada, teto total de 1 MiB) permanece vivo na RAM dentro de `this.cache` até que `s.expires` expire (até 24,8 dias via `2147483647` ms) ou seja empurrado pelo LRU.
  2. **Reutilização após revogação se o snapshot voltar a ser elegível sem alteração de chave:** Caso uma permissão/estado transiente oscile (`visible: false` -> `visible: true` ou toggle de estado que mantenha os mesmos campos em `Snapshot` dentro do mesmo `expires`), a nova assinatura encontrará a entrada retida do cache pré-revogação via `this.cache.get(key)`. *(Nota positiva: se `eligible(s)` estiver falso no momento do retorno, `fresh(job)` em `l.104` barra a publicação — portanto não há entrega enquanto o snapshot estiver inelegível, mas há retenção indevida e reaproveitamento sem revalidação caso o estado original reapareça sem incremento de `consentGeneration`).*
  3. **Entrada expirada morta no cache quando timer atrasa:** Se o relógio avançar além de `s.expires` enquanto o timer da linha `122` sofre throttling pelo navegador, `fresh()` na linha `132` cancela o `job`, mas não executa `this.evict(job.key)` sobre a entrada já vencida no cache.
- **Teste recomendado:** Subscrever row válida (popula cache), alterar para `{ html: false }` ou `{ accepted: false }` disparando `fresh()`/cancelamento, restaurar exatamente o snapshot anterior (mesmo `consentGeneration`/`expires`) e verificar que houve cache **miss** (nova chamada ao `worker.postMessage` após re-autorização) e redução imediata do contador de entradas/bytes do cache na revogação.

---

### 2.2 Demais Achados de Segurança, Concorrência, Autoridade e Isolamento

| Sev. | Classificação | Local | Evidência e Mecanismo | Mitigação / Teste Recomendado |
| :--- | :--- | :--- | :--- | :--- |
| **Média** | **Bug Confirmado (Recursão / Reentrância)** | `controller.ts:86-93, 109-162` | `pump()` (`l.132`) -> `fresh()` -> `cancel()` -> `pump()`, e `pump()` (`l.139, 141-143`) -> `finish()` -> `pump()` formam **recursão síncrona mútua**. Com 64 hits de cache ou mensagens narrativas puras, empilha 64+ frames síncronos. Se `job.publish()` reentrar em `select()`, a ordem em `pending` e `active` pode ficar sujeita a efeitos colaterais intermediários. | Transformar `pump()` em um **laço iterativo `while`** com guarda de reentrância (`pumping`), evitando recursão de `finish()`/`cancel()`. |
| **Média** | **Risco Teórico (Isolamento entre Sessões no Worker)** | `controller.ts:150` e `worker.ts:1-4` | `ProjectionWindow` reutiliza uma única instância de `this.worker` ao longo de toda a vida da aba. Hoje `worker.ts` apenas invoca `project(data)` (função pura sem estado global mutável), logo **não há vazamento entre sessões na `B.3C`**. Porém, na `B.4` (se o Worker mantiver cache de `css-tree` ou tabela compartilhada), reutilizar o Worker entre trocas de sessão cria vetor de estado residual. | Formalizar invariante de Worker 100% *stateless* (sem cache em módulo no Worker) ou terminar e recriar o Worker em `invalidate()` / mudança de `session`. |
| **Baixa-Média** | **Defeito Confirmado (Invariante de `identity`)** | `controller.ts:19` | `JSON.stringify(s)` depende da **ordem de inserção das chaves** do objeto `Snapshot` e omite propriedades `undefined`. Dois snapshots semanticamente idênticos construídos com ordem de campos diferente geram chaves distintas (cache miss falso), e alterações puramente cosméticas (`theme`, `preferences`) invalidam o cache de parsing HTML. | Separar estritamente `authorityCheck(s)` (todos os campos de segurança/contexto) da chave de cache pura `(parserVersion, policyVersion, sha256(source), locale)`. |
| **Baixa** | **Defeito Confirmado (Dependência implícita de `parseError`)** | `parse.ts:28` e `model.ts:27` | `Object.fromEntries(t.attrs.map(a => [a.name, a.value]))` depende de `onParseError: reject` abortar antes em `duplicate-attribute`; além disso `out` em `model.ts:27` usa `{}` comum em vez de `Object.create(null)`. | Validar unicidade de `a.name.toLowerCase()` explicitamente antes de montar o mapa e usar `Object.create(null)` antes de congelar. |
| **Baixa** | **Melhoria de Desempenho (`Visibility` / `parseFragment`)** | `controller.ts:37`, `parse.ts:71-72` | (1) `document.hidden` destrói todo o cache em `clearWork()`, forçando re-parse de todas as mensagens toda vez que o usuário troca de aba rapidamente; (2) `parseFragment(serialize(root))` roda em runtime até para `Shadow DOM`, que nunca usa `serialize()`. | Avaliar manutenção do cache puramente estrutural (sem dados de sessão) entre trocas rápidas de aba quando não houver revogação; restringir `parseFragment(serialize(root))` ao adaptador `frame` ou suíte de testes. |

---

## Objetivo 3 — Resolver o Bloqueio de Validação de Rede no Windows 11

### 3.1 Diagnóstico do Bloqueio Atual
Na `OBS-014.3B.3C`, o agente executou corretamente:
- Interceptação Playwright (`context.route`),
- Proxy loopback de rejeição (`--proxy-server`),
- Regras de resolvedor interno do Chromium (`--host-resolver-rules=MAP * ~NOTFOUND`),
- Telemetria interna `--log-net-log`,
- Controles positivos locais em Node (`OBS-014.3B.3C-report.md:18`).

**Por que isso NÃO encerra o gate de isolamento independente [ANÁLISE ESTÁTICA + DOCUMENTAÇÃO EXTERNA]:**
1. Todas as barreiras aplicadas ao navegador pertencem ao **próprio Chromium**. Um bug de engine, DNS-over-HTTPS (DoH), socket UDP direto ou conexão feita antes de `page.goto()` (como o *probe* IPv6 UDP no startup registrado no relatório) não é barrado por mecanismo externo.
2. O controle positivo feito em um processo Node separado provou apenas que a porta loopback/DNS sintético local respondia ("reachability only"), **não provou** que o mecanismo de bloqueio impediria o `chrome.exe` (ou seu subprocesso `NetworkService`) de abrir um socket externo real nem que o observador registraria tal tentativa.
3. **Armadilha específica de DNS no Windows 11 [DOCUMENTAÇÃO EXTERNA]:**
   - No Windows, `getaddrinfo`/`DnsQuery` normalmente envia consultas via **ALPC/RPC ao serviço do sistema `svchost.exe (Dnscache)`**, que emite o pacote UDP/53 com o PID do `svchost.exe`, **não** do `chrome.exe`.
   - Adicionalmente, o Chromium dispara vários subprocessos (`--type=utility --utility-sub-type=network.mojom.NetworkService`, GPU, renderer) com seu próprio Async DNS Client que podem abrir sockets TCP/UDP diretamente. Qualquer observação ou bloqueio que olhe apenas o PID pai do navegador **perde os subprocessos e/ou as queries via `Dnscache`**.

### 3.2 Comparação Técnica no Windows 11 (Sem Instalações / Sem Alterações Permanentes)

| Alternativa | Papel (Observação vs Bloqueio) | Privilégios / Requisitos no Win11 | Atribuição a Subprocessos do Chromium | Cobertura: DNS (`Dnscache` + UDP 53), TCP, UDP, Diretas & Loopback | Veredicto para o Cenário Atual (`sem Admin`, `sem WSL`, `PktMon negado`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. PktMon (`pktmon.exe`)** | **Apenas Observação** (não bloqueia). | **Exige Admin** (carrega driver/sessão `PktMon` no kernel). Confirmado *Access Denied* sem elevação. | Captura em camada NDIS/WFP sem atribuir facilmente a PID isolado sem correlação ETW. | Captura TCP, UDP, DNS na NIC e loopback; **zero bloqueio**. | **Inviável sem sessão elevada.** Útil apenas em conjunto com WFP caso uma execução elevada efêmera seja autorizada. |
| **2. ETW (`Microsoft-Windows-TCPIP`, `DNS-Client`, `Kernel-Network`)** | **Apenas Observação** (não bloqueia). | **Exige Admin** (ou grupo *Performance Log Users* pré-configurado) para sessões de rede globais de kernel. | **Excelente:** eventos trazem `PID`, IP/porta de origem e destino; `DNS-Client` inclui consulta no `Dnscache`. | Cobre TCP, UDP, DNS (`Dnscache` + diretas) e loopback (`127.0.0.1`). | **Inviável como usuário padrão sem privilégios**; ótima opção de observação independente se executada em runner autorizado. |
| **3. WFP (`FwpmEngineOpen` / Firewall dinâmico)** | **Bloqueio Efetivo no Kernel** (+ auditoria de *WFP Drop Events* no Event Log). | **Exige Admin** para abrir sessão no *Base Filtering Engine* (BFE). **Vantagem crucial:** filtros criados com `FWPM_SESSION_FLAG_DYNAMIC` **evaporam automaticamente** quando o processo fecha — zero alteração permanente! | **Total por caminho de imagem (`chrome.exe`)**: abrange o processo pai e **todos** os subprocessos `NetworkService`/renderer automaticamente. | Bloqueia TCP, UDP e IPs diretos (permitindo loopback). **Limitação crítica de DNS:** bloquear apenas `chrome.exe` no WFP **NÃO** bloqueia consulta RPC ao `svchost.exe (Dnscache)` a menos que a regra dinâmica também bloqueie porta `53` / `853` no filtro da sessão ou desative `Dnscache` para o alvo. | **Excelente solução Win11 nativa com alteração zero persistente**, *desde que* o dono autorize explicitamente a execução do wrapper efêmero elevado (ou CI Win11 elevado). |
| **4. AppContainer (`CreateAppContainerProfile` sem `internetClient`)** | **Bloqueio Efetivo no Kernel** (WFP aplicado pelo token de segurança). | **Não exige Admin** para criar perfil em `HKCU` e lançar processo sem `internetClient`. **Porém**, liberar loopback (`CheckNetIsolation LoopbackExempt`) **exige Admin**! | **Total por herança de Token:** todos os processos filhos herdam o AppContainer SID. | Bloqueia TCP, UDP, conexões diretas **e bloqueia resolução DNS externa mesmo via `Dnscache`**! **Bloqueio colateral:** bloqueia também `127.0.0.1` por padrão (exige `CheckNetIsolation` ou eliminar servidor TCP usando `page.setContent`/Pipes) e **pode falhar ao aninhar o sandbox próprio do Chromium** (`[HIPÓTESE NÃO VERIFICADA]`). | **Não garante observação independente** (sem log de pacotes) e arrisca quebra de loopback/sandbox do Chromium sem Admin. Não resolve sozinho o gate sem teste empírico prévio. |
| **5. Windows Sandbox (`.wsb` com `<Networking>Disable</Networking>`)** | **Bloqueio Efetivo Total** (VM Hyper-V descartável **sem placa de rede virtual**). | Exige Windows 11 Pro/Enterprise/Edu com recurso opcional *Windows Sandbox* **já habilitado**. Depois disso, roda sem alteração alguma no sistema host; tudo é apagado ao fechar. | **Total (nível de VM):** inclui `chrome.exe`, subprocessos, `svchost.exe (Dnscache)` e qualquer processo da VM. | Bloqueia **100%** TCP, UDP, DNS, DoH e *probes* de startup; **`127.0.0.1` loopback continua 100% funcional** dentro da VM! | **Melhor opção no Windows 11** caso Windows Sandbox já esteja habilitado no host. |
| **6. Isolamento temporário em CI / Ambiente Linux (`unshare -r -n` ou container `--network=none`)** | **Bloqueio Efetivo + Observação Independente (`tcpdump` / `ss`)** | Zero alteração ou privilégio no Windows 11 local; usa namespace de kernel Linux (`CLONE_NEWNET`) sem root real (`unshare -r -n`). | **Total por namespace:** pai, filhos, threads e bibliotecas ficam presos no mesmo namespace sem rotas nem NIC física. | Bloqueia **100%** TCP, UDP, DNS, raw sockets desde antes do `launch` até o `close`; **`lo` funciona**; `tcpdump -i any` prova 0 pacotes externos com controle positivo trivial. | **Solução mais barata, determinística e livre de impasses de privilégio** caso a validação possa rodar em CI Linux / VM efêmera autorizada. |

### 3.3 Conclusão Honesta sobre o Impasse no Windows 11 Sem Privilégios
**[DOCUMENTAÇÃO EXTERNA + ANÁLISE ESTÁTICA]** No Windows 11 padrão, operando estritamente como usuário sem elevação, sem WSL e sem Windows Sandbox pré-habilitado:
- **Não existe mecanismo nativo em *user-mode* capaz de observar pacotes de kernel e bloquear DNS (`Dnscache`) + sockets de subprocessos do Chromium de forma independente do navegador.**
- Proxy HTTP, `--host-resolver-rules`, CSP, `Shadow DOM` e `context.route()` são defesas úteis em camadas ou testes funcionais, mas **não substituem** isolamento independente de SO.
- **Implicação prática:** Exigir esse gate em Windows 11 **exige explicitamente** escolher uma das 3 vias autorizadas pelo dono (sem jamais incorporar ferramentas de teste no produto final):
  1. Rodar em **Windows Sandbox** (`.wsb` com `<Networking>Disable</Networking>`), se o recurso já existir na máquina;
  2. Autorizar pontualmente um **wrapper de teste elevado efêmero** usando **WFP dinâmico (`FWPM_SESSION_FLAG_DYNAMIC` — zero regras gravadas em disco) + `pktmon`/ETW**, cobrindo explicitamente `chrome.exe`, seus filhos e bloqueio temporário de UDP/TCP porta 53 (`Dnscache`) durante a janela de teste;
  3. Executar o gate de rede independente em **ambiente Linux/CI (`unshare -r -n` + `tcpdump`)**, mantendo os demais testes funcionais no Windows 11.

---

## Objetivo 4 — Plano Mínimo para a `OBS-014.3B.3D` (Destravar `B.3C` Sem Restrições Permanentes)

O objetivo da `B.3D` deve ser **exclusivamente fechar os defeitos confirmados de segurança/estabilidade e cumprir os gates de validação pendentes**, mantendo intacta a política de compatibilidade ampla com SillyTavern (HTML/CSS moderno planejado para a `OBS-014.3B.4`).

### 4.1 Correções Indispensáveis (Escopo Cirúrgico)
1. **`controller.ts` — Validação de tamanho antes de `identity()` e chave segura (`Ponto 1`):**
   - Checar `source.length > limits.input || bytes(source) > limits.input` (e teto razoável para campos de `Snapshot`) em `select()` antes de gerar chave de cache.
   - Substituir `JSON.stringify(s)` por verificação direta de campos de autoridade em `fresh()` + chave de cache enxuta via digest (`SHA-256` assíncrono no Worker ou hash rápido no host + versão de política + contexto de sessão, sem reter `source` bruto na chave).
2. **`controller.ts` — Capacidade, `'overscan'`, reentrância e revogação de cache (`Pontos 2 e 3`):**
   - Remover `throw new RangeError` quando `priority === 'overscan'` ou em estouro de 64 linhas (retornar `publish(null)` + `() => {}` para `'overscan'`, e para `'visible'` tratar fila/excedente sem quebrar o componente React chamador).
   - Substituir recursão `pump() -> finish()/cancel() -> pump()` por laço `while` iterativo; jamais disparar `this.pump()` no meio de `select()` antes de concluir a inserção do `job`.
   - Chamar `this.evict(job.key)` quando `fresh(job)` falhar por revogação de autoridade (`html: false`, `accepted: false`, `validated: false`, `omp: true`, `epoch`/`expires`) e em `cancel(job)` quando oriundo de revogação, evitando retenção de projeções revogadas na RAM.
3. **`parse.ts` — Reduzir falsos positivos de narrativa RP:**
   - Ampliar a regra de preservação literal de marcadores comuns de RP sem tags HTML aninhadas (ou tolerar fechamento isolado / atributos simples em prosa não-HTML) e continuar isolando falhas locais de forma segura sem degradar mensagens inteiras por linhas de diálogo como `<system>...</system>`.
   - Manter inalterados (sem ampliar restrições permanentes) os limites provisórios apenas como teto experimental até a calibragem da `B.4`.
4. **`parse.ts:28` — Duplicata de atributos explícita:**
   - Verificar chaves duplicadas (case-insensitive) na entrada do `Tokenizer` sem depender exclusivamente de `onParseError`.

### 4.2 Testes de Regressão Obrigatórios a Incluir na `B.3D`
1. **DoS / Tamanho pré-chave:** `select()` com `source` de 2 MB verificando retorno `'limit'` sem reter `2 MB` em `job.key` e sem `RangeError`.
2. **Capacidade 64+ e reentrância:** `64 visible + 1 overscan` (não lança exceção), `64 visible + 1 visible` (comportamento gracioso), e `publish` chamando `select()`/`cancel()` reentrante durante deslocamento de capacidade.
3. **Revogação + Cache Eviction:** Popular cache -> revogar permissão individual (`html: false` / `accepted: false` / `expires` vencido) -> confirmar limpeza imediata do cache e cache *miss* caso permissão volte a ser concedida.
4. **Prosa RP e isolamento local:** Mensagens mistas com `<system>msg</system>`, `<ooc>(nota)</ooc>`, blocos válidos + bloco simples inválido garantindo preservação da narrativa Markdown.

### 4.3 Estratégia de Validação Independente de Rede (Com Controles Positivos Reais)
Executar `test/browser/semantic.spec.ts` do **spawn (`chromium.launch()`) até depois do `browser.close()`** em uma das três opções validadas:
- **Opção A (Windows Sandbox `.wsb` com `<Networking>Disable</Networking>`):** Verificar previamente no host se Windows Sandbox está disponível; executar bateria + controle positivo dentro da VM tentando DNS (`control.invalid:53`), UDP direto e TCP direto para `192.0.2.1:443` (falha esperada no kernel) e loopback `127.0.0.1` (sucesso esperado).
- **Opção B (Wrapper WFP dinâmico + `pktmon`/ETW aprovado pelo dono em sessão única):** Criar filtros `FWPM_SESSION_FLAG_DYNAMIC` bloqueando saída de `chrome.exe` (todos os filhos) + porta `53`/`853` e registrar captura desde antes de `chromium.launch()`, comprovando em controle positivo executado *dentro do mesmo wrapper* que tentativas externas são bloqueadas e aparecem no log de queda/captura, enquanto `semantic.spec.ts` produz **0 eventos externos** do início ao fim (incluindo o *probe* IPv6 de inicialização!).
- **Opção C (Runner Linux/CI `unshare -r -n` + `tcpdump`):** Caso as Opções A e B sejam inviáveis no Windows 11 local sem elevação permanente.

### 4.4 Acessibilidade Manual Obrigatória
Antes de encerrar `B.3D`, registrar evidência manual reproduzível em `docs/evidence/`:
- Navegação completa com **NVDA ou Windows Narrator** no Chromium (EN e PT-BR) cobrindo narrativa React, leitura de `<meter>`/`<progress>` (`aria-label`), abertura/fechamento de `<details>` em `Shadow DOM` e `iframe`, retorno de foco após `Collapse` e botão `"Ver original"`.
- **Reflow real a 200% de zoom de navegador desktop (`Ctrl + +`)** (complementando o `setPageScaleFactor` já automatizado) sem perda de texto nem barra horizontal indevida em `1024px` e `320px`.

### 4.5 Critérios Objetivos de Aprovação da `OBS-014.3B.3D`
A `B.3D` só passa de `BLOCKED` para `READY FOR B.4` quando **todos** os critérios abaixo forem atendidos:
1. Todos os 4 itens de correção (`4.1`) implementados e cobertos pelos testes de regressão (`4.2`), mantendo `ProjectionWindow` sem regressões de autoridade.
2. Suíte completa offline aprovada (`check`, `build`, `Vitest` ≥ 539 casos, `Playwright` ≥ 108 casos, 0 skips/retries ocultos).
3. **Prova independente de isolamento de rede no nível do SO** (não apenas Playwright/proxy/NetLog) cobrindo startup até encerramento do navegador, acompanhada de **controle positivo falhando no bloqueio de DNS + TCP + UDP diretos e passando em loopback**.
4. Relatório de **avaliação manual de leitor de tela + zoom reflow 200%** anexado às evidências.
5. **Zero introdução de restrições permanentes de CSS/HTML** que comprometam a etapa `OBS-014.3B.4` (`css-tree` + `adoptedStyleSheets` + compatibilidade SillyTavern).

### 4.6 Limitações Residuais Aceitas na `B.3D`
- `Shadow DOM` continua **não sendo fronteira de segurança para scripts ou origem** — permanece restrito exclusivamente a marcação HTML passiva até que um `iframe` em origem sandbox dedicada (Tier 2) seja criado para extensões JS futuras.
- CSS de autor (`<style>`, `style="..."`, abas `:checked`) e Markdown inline dentro de containers HTML continuam intencionalmente desabilitados até `OBS-014.3B.4A/4B`.
- Caso a validação de kernel em Windows 11 local permaneça bloqueada por política do ambiente (sem Sandbox e sem autorização de execução elevada efêmera), a validação oficial de SO deve ser delegada ao runner Linux (`unshare -r -n` + `tcpdump`), registrando essa restrição de plataforma explicitamente sem flexibilizar o gate.

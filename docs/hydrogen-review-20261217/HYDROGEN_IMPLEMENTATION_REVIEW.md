# Revisão Crítica de Implementação e Arquitetura — `OBS-014.3B.3B` (Hydrogen / Semantic Islands)

**Autor:** Arquitetura de Software e Revisão Técnica Independente  
**Data:** 2026-12-17  
**Artefatos Auditados:** `docs/hydrogen-review-20261217/implementation/*` (commit reportado `453872ef4468a3ed77bc5b6d0ad2cb1b7db84841`), em confronto com `docs/hydrogen-review-20261217/HYDROGEN_ARCHITECTURE_REVIEW.md` e os documentos de pesquisa/planejamento em `docs/hydrogen-review-20261217/`.  
**Escopo:** Revisão somente-leitura do código, testes, metodologia de benchmark e decisões arquiteturais. Nenhum arquivo de código ou dependência foi modificado.

---

## Classificação de Evidências e Severidade

- **[PROBLEMA COMPROVADO]**: Defeito, inconsistência ou limitação verificada diretamente no código-fonte, testes ou relatório final inspecionados.
- **[RISCO POTENCIAL]**: Fragilidade latente que tende a se manifestar ao integrar com o feed real de produção ou ao habilitar CSS de autor na `OBS-014.3B.4`.
- **[HIPÓTESE]**: Inferência técnica dependente de medição em hardware alvo ou execução futura.

Níveis de severidade adotados: **Crítica** (quebra de segurança/autoridade/corrupção), **Alta** (degradação severa de UX, perda funcional ou bloqueio de evolução), **Média** (ineficiência, fragilidade de manutenção ou cobertura incompleta), **Baixa** (higiene de código e refinamento).

---

## Sumário Executivo

A implementação experimental entregue pelo Codex Astra cumpre com rigor exemplar a **higiene de dependências e fronteira de autoridade**: `parse5@7.1.2` + `entities@4.5.0` verificados por SHA-512, Worker único sem acesso a credenciais/estado de sessão, construção DOM explícita por `createElement`/`createTextNode` no `Shadow DOM` (sem `innerHTML`), `iframe sandbox=""` opaco sem scripts, congelamento recursivo (`Object.freeze`) da árvore validada e zero vazamento observado na telemetria do Chromium. A mudança de escopo adotada após nossa revisão anterior (`Part[]` intercalando `<NarrativeText>` React e ilhas isoladas, mais a comparação lado a lado `shadow` vs `frame`) confirmou empiricamente a superioridade do `Shadow DOM` em altura natural e menor custo multi-janela (~3,8–3,9× na métrica `Six windows`).

Entretanto, **uma auditoria linha a linha revela problemas estruturais importantes que não podem passar para a fase `OBS-014.3B.4` sem correção**:

1. **Invalidação catastrófica no `ProjectionWindow` (`controller.ts`) [Alta]:** A expiração de *um único* job ou *uma única* entrada de cache dispara `this.invalidate()`, destruindo **toda a janela (12 jobs, cache inteiro e Worker)**. O mesmo ocorre em todo evento `visibilitychange` — inclusive quando o usuário *volta* para a aba (`document.hidden === false`).
2. **Cache anunciado como LRU é FIFO, desperdício de chave e cache miss artificial (`controller.ts`) [Alta]:** `identity(s)` serializa o `Snapshot` completo (incluindo `expires`, `revision` e até 64 KiB de texto bruto) na chave do `Map` e não promove acertos (`cache.get`). Em um feed com várias revisões ou snapshots renovados, o cache sofre *miss* desnecessário e infla memória.
3. **Degradação atômica de toda a mensagem para `<pre>` por falsos positivos comuns em RP (`model.ts`, `parse.ts`, `Panels.tsx`) [Alta]:** Qualquer linha começando com `<char>`, `<System>`, `<br>` ou bloco indentado com 4 espaços (`    <div>`) dispara `candidates()`, falha em `island()` e derruba **a mensagem inteira** (incluindo narrativa Markdown e ilhas válidas) para `<pre>{view.original}</pre>`.
4. **Contradição de UX no adaptador `Shadow DOM` (`Panels.tsx`, `panels.css`) [Média-Alta]:** O protótipo encapsula cada ilha com cabeçalho fixo (`Story panel` + `Expand`) e limita `.containment` a `max-height: 22rem; overflow: auto`, reproduzindo artificialmente o *scroll trapping* que o `Shadow DOM` deveria eliminar — além de não instalar folha base `:host` dentro da `ShadowRoot`.
5. **Autocrítica à nossa revisão anterior (`HYDROGEN_ARCHITECTURE_REVIEW.md`) [Crítica para `OBS-014.3B.4`]:**
   - Nossa sugestão anterior de converter `style="..."` em classes `.obs-i-N` no fim do `cssText` **quebra a cascata CSS**, porque perde a especificidade `(1,0,0,0)` do estilo inline frente a seletores `#id.classe` do autor. A alternativa correta é validar propriedades/valores no Worker e aplicar via CSSOM (`element.style.setProperty(prop, val, priority)`) ou estratificação explícita com `@layer`.
   - Nossa recomendação de "tokenizador CSS customizado (~400 linhas)" subestima o risco de cantos da sintaxe CSS Level 3 (`calc()`, `:has()`, escapes, recuperação de erros em seletores) quando a compatibilidade total com SillyTavern entrar em jogo; **CSSTree** merece reavaliação séria frente a um parser manual.

---

## 1. Segurança do Parser e dos Dois Adaptadores (`shadow` e `frame`)

### Pontos sólidos verificados
- **`parse.ts:20-39` (`island`):** Uso direto do `Tokenizer` do `parse5` com `onParseError: reject`, `onComment: reject`, `onDoctype: reject`, `onNullCharacter: reject`, `onEof: reject` e rejeição de *self-closing* (`check(!t.selfClosing)`). Impede que o parser HTML faça *error recovery* silencioso (como fechar tags implicitamente ou engolir prosa narrativa ao redor) e bloqueia comentários/namespaces estrangeiros (`<svg>`, `<math>`), neutralizando vetores clássicos de *mXSS* como `hostile[11]` (`<math><mtext><table>...`).
- **`Panels.tsx:17-23` (`build`):** O adaptador `shadow` constrói o DOM exclusivamente com `document.createElement(node.tag)`, `element.setAttribute(key, value)` e `document.createTextNode(node)` — zero `innerHTML`, `outerHTML`, `insertAdjacentHTML` ou `srcdoc`.
- **`Panels.tsx:36-42` (`Island` / `frame`):** O `iframe` recebe `sandbox.value = ''`, `referrerPolicy = 'no-referrer'` e `srcdoc = envelope(root, locale)` com CSP interna explícita (`default-src 'none'; base-uri 'none'; form-action 'none'`, `model.ts:105`), mantendo `contentDocument === null` (verificado em `semantic.spec.ts:109`).

### Achados e Fragilidades

| Sev. | Classificação | Local | Evidência e Impacto | Correção Proposta |
| :--- | :--- | :--- | :--- | :--- |
| **Média** | **[RISCO POTENCIAL]** | `parse.ts:28` e `model.ts:27` (`fields`) | `Object.fromEntries(t.attrs.map(a => [a.name, a.value]))` sobrescreveria atributos duplicados se `onParseError` não disparasse antes; além disso, `out` em `model.ts:27` é um literal `{}` comum em vez de `Object.create(null)`. Embora a allowlist atual rejeite `__proto__`, o acoplamento implícito ao disparo de `parseError` do `parse5` fragiliza invariantes defensivas. | Construir `attrs` com verificação explícita de duplicidade em `Map` (case-insensitive) antes de congelar, e usar `Object.create(null)` para dicionários internos antes do congelamento. |
| **Média** | **[PROBLEMA COMPROVADO]** | `Panels.tsx:31-35` e `panels.css:8` | O comentário em `panels.css:7` admite: *"The containing box is outside the shadow host. No author sheet is installed."* A `ShadowRoot` não possui folha `:host` interna com `all: initial; contain: layout paint style; box-sizing: border-box`. Hoje estilos do host (`color`, `font`, `line-height`) vazam para dentro do Shadow DOM, e, quando houver CSS de autor, não há barreira no `:host` contra `cursor`, herança de seleção ou estouro interno se a caixa externa mudar. | Instalar folha base imutável compartilhada (`adoptedStyleSheets`) na `ShadowRoot` definindo `:host { all: initial; display: block; width: 100%; max-width: 100%; box-sizing: border-box; contain: layout paint style; transform: translateZ(0); ... }`. |
| **Média** | **[RISCO POTENCIAL]** | `Panels.tsx:31-35` (`Shadow DOM` vs `frame`) | Como o próprio relatório da Astra reconhece (`OBS-014.3B.3B-report.md:29`), `Shadow DOM` compartilha origem JS, histórico de navegação, cookies/storage da aba (inexistentes no cofre, mas mesma origem) e *event paths* com o documento pai. Embora a etapa atual não permita `<script>`, `<svg>`, `<a>`, `id`/`name` ou CSS de autor, **Shadow DOM não fornece contenção de scripts nem de exfiltração caso futuras tags/CSS liberados tenham falha de sanitização**. | Manter a fronteira estrita: `Shadow DOM` exclusivamente para HTML/CSS **passivos** sem scripts; qualquer extensão JS ou widget interativo programável deve ir para `iframe` em origem sandbox dedicada na Fase 2. |
| **Baixa** | **[PROBLEMA COMPROVADO]** | `model.ts:99-103` (`serialize`) | `serialize()` fecha todas as tags explicitamente (`</tag>`), funcionando hoje apenas porque `tags` (`model.ts:9-11`) não contém nenhum *void element* HTML (`<br>`, `<hr>`, `<img>`, `<input>`). Se `<br>`, `<hr>` ou `<input type="radio">` forem adicionados na etapa seguinte para compatibilidade com SillyTavern, `serialize()` gerará `<input></input>` inválido e quebrará a equivalência com `parseFragment` em `parse.ts:72-73`. | Se `serialize()` for mantido para o adaptador `frame` ou testes, tratar *void elements* HTML explicitamente (`area`, `base`, `br`, `col`, `embed`, `hr`, `img`, `input`, `link`, `meta`, `source`, `track`, `wbr`). |

---

## 2. Possíveis Falhas de Sanitização, Isolamento, Autoridade e Cache

### 2.1 Invalidação global da janela por expiração individual ou troca de aba (`controller.ts`)
- **Severidade:** **Alta** — **[PROBLEMA COMPROVADO]**
- **Evidência:**
  - `controller.ts:56`: `timer: window.setTimeout(this.invalidate, ...)` — cada job agenda `this.invalidate`.
  - `controller.ts:91`: `expiry: window.setTimeout(this.invalidate, ...)` — cada entrada no cache agenda `this.invalidate`.
  - `controller.ts:33`: `document.addEventListener('visibilitychange', this.invalidate, {signal})`.
  - `controller.ts:37-45`: `invalidate()` cancela o Worker, **limpa todo o cache**, **limpa todos os jobs** e chama `job.publish(null)` para todas as mensagens montadas.
- **Impacto:**
  1. Se a Mensagem #1 tiver `expires` menor que as Mensagens #2–#12, ao expirar a Mensagem #1 o controlador destrói as 12 mensagens da tela inteira, inclusive as válidas!
  2. Ao voltar para a aba do navegador (`visibilitychange` com `document.hidden === false`), `this.invalidate` dispara **novamente**, apagando os painéis visíveis na tela; como `this.jobs` é esvaziado, os painéis não voltam a renderizar sozinhos até que o componente React remonte ou chame `select()` outra vez.
- **Correção:** Separar `evictCacheKey(key)` e `expireJob(job)` de `invalidate()` (que deve ser reservado para `abort`/troca de sessão/revogação global). Em `visibilitychange`, agir apenas quando `document.hidden === true` (ou pausar processamento em background sem destruir estado válido caso o usuário queira apenas alternar de aba rapidamente, revalidando `fresh()` ao retornar).

### 2.2 Cache FIFO mascarado de LRU e chaves inchadas por metadados de sessão (`controller.ts`)
- **Severidade:** **Alta** — **[PROBLEMA COMPROVADO]**
- **Evidência:**
  - `controller.ts:104`: `const hit = this.cache.get(key)` lê sem remover e reinserir; na linha 86, `this.cache.keys().next().value` remove o item mais antigo por inserção (**FIFO**, não LRU).
  - `controller.ts:19`: `const identity = (s: Snapshot) => JSON.stringify(['parse5@7.1.2', 'semantic-1', s])`.
  - `controller.ts:83`: `const size = bytes(job.key) + bytes(JSON.stringify(result))`.
- **Impacto:**
  1. Como `s` inteiro entra na chave do cache — incluindo `expires` (timestamp mutável!), `revision`, `head`, `epoch`, `session`, `consentGeneration` e `source` + `display.text` completos (até 64 KiB por chave!) — **duas visualizações do mesmo HTML em turnos/revisões diferentes ou após renovação de `expires` nunca acertam o cache**. Isso fica evidente em `test/browser/semantic.spec.ts:170`: as 1.000 linhas geram 1.000 chaves distintas (`revision: String(i)`) para exatamente o mesmo texto!
  2. Guardar `s.source` e `s.display.text` inteiros dentro da string da chave do `Map` duplica o consumo de RAM antes mesmo de armazenar `result`.
- **Correção:** Desacoplar em duas camadas:
  - **Identidade de autoridade (`authorityKey`):** verificada sincronamente no host via `fresh(job)` (`session`, `branch`, `head`, `epoch`, `audience`, `consentGeneration`, `expires`, `html`, `omp`, `display.authorized`).
  - **Chave do cache de parsing (`parseKey`):** `${parserVersion}:${policyVersion}:${sha256(sourceForParse)}` (com LRU real via `cache.delete(key); cache.set(key, entry)` no `hit`), armazenando apenas `Part[] | Loss` congelado — sem guardar `Snapshot` inteiro na chave.

### 2.3 Inconsistência no tratamento de `<obs_...>` e teto rígido de 12 jobs (`controller.ts`)
- **Severidade:** **Média** — **[PROBLEMA COMPROVADO]**
- **Evidência:**
  - `controller.ts:16`: `eligible()` testa `!/<\/?obs_/i.test(s.source)` (retirada silenciosa: `publish(null)`).
  - `controller.ts:107`: `pump()` testa `/<\/?obs_/i.test(source)` sobre `display.text` (resultado: erro visível `'markup'` + `<pre>`). Assim, um `<obs_tag>` produzido por Regex Display é tratado diferente de um `<obs_tag>` no texto original; além disso, em `semantic-fixtures.ts` e `model.ts`, tags `<obs_*>` sequer existem na allowlist (`tags`), então já seriam rejeitadas ou escapadas como texto.
  - `controller.ts:54`: `if (... || this.jobs.size >= 12 || ...) { publish(null); return () => {} }`. Em feeds reais com mensagens curtas, mais de 12 mensagens cabem facilmente na tela simultaneamente (ou na margem de *overscan*). A 13ª mensagem fica silenciosamente sem painel nem fallback informativo.
- **Correção:** Unificar a regra de `<obs_*>` (ou delegar ao contrato OMP estruturado, sem gambiarras textuais no parser) e remover o limite cego de 12 jobs por rejeição silenciosa, substituindo por fila com prioridade de viewport (visíveis primeiro, *overscan* depois).

### 2.4 Detalhes menores de validação (`model.ts`)
- **Severidade:** **Baixa** — **[PROBLEMA COMPROVADO]**
- `model.ts:46`: `check(key==='value'||key==='max'||key==='min'&&tag==='meter')` depende de precedência implícita de `&&` sobre `||`. Recomenda-se parentização explícita: `(key === 'min' && tag === 'meter')`.
- `model.ts:54-55`: `<progress aria-label="Carregando">` (sem `value`, barra indeterminada padrão HTML5) falha em `Number(undefined)` -> `NaN`, caindo em `'markup'`.

---

## 3. Correção da Segmentação `Part[]` e Preservação da Narrativa

Esta é uma das áreas mais frágeis do protótipo atual ao sair dos fixtures sintéticos rumo a chats reais de RPG/SillyTavern.

### 3.1 Degradação atômica da mensagem inteira para `<pre>` cru (`Panels.tsx`, `parse.ts`, `model.ts`)
- **Severidade:** **Alta** — **[PROBLEMA COMPROVADO]**
- **Evidência:**
  - `Panels.tsx:73`: `{loss||original?<pre>{view.original}</pre>: ...}`. Quando `project()` retorna qualquer `Loss` (`'limit'`, `'markup'`, `'style'`), **a mensagem inteira perde sua formatação Markdown** (vira `<pre>` monoespaçado cru) e **todas as ilhas válidas da mesma mensagem são descartadas**.
  - `model.ts:109-119` (`candidates`): dispara candidato em **qualquer** linha não cercada onde `trimStart()` comece com `/^<[a-z]/i`.
- **Cenários reais que quebram uma mensagem inteira hoje:**
  1. **Prosa ou logs de RPG com colchetes angulares:** Uma linha de narrativa normal começando com `<Char> sorriu`, `<System: Quest updated>`, `<whisper>` ou `<br>` no início da linha é tratada como ilha HTML por `candidates()`, falha em `island()`, e transforma 2.000 palavras de Markdown formatado em um bloco `<pre>` ilegível!
  2. **Blocos de código indentados com 4 espaços (CommonMark):** `candidates()` executa `match[0].trimStart()` (`model.ts:112`), apagando a indentação. Assim, um exemplo didático `    <div>exemplo</div>` é confundido com HTML ativo; se tiver erro ou `<script>`, derruba a mensagem inteira!
  3. **Cercas de código dentro de blockquotes (`> \`\`\`html`) ou HTML contendo `<pre>\n\`\`\`\n</pre>`:** Blockquotes `> ` não são reconhecidos como cerca em `candidates()`, e `parse.ts:64` proíbe ` ``` ` ou `~~~` em qualquer linha interna de uma ilha válida.
  4. **Texto Markdown na mesma linha após `</div>` (`<div>ok</div> *suspiro*`)** ou **HTML inline em prosa (`Ela tinha <span class="red">sangue</span> nas mãos`)**: Rejeitados por `parse.ts:41` (`/^[ \t]*(?:\r|\n|$)/`), novamente derrubando toda a mensagem para `<pre>`.
  5. **`<table><tr><td>...</td></tr></table>` sem `<tbody>` explícito** (`semantic-fixtures.ts:20`): HTML5 válido em presets antigos, mas bloqueado em `model.ts:74`.

- **Correção recomendada:**
  1. **Fallback por ilha, não por mensagem:** Se uma ilha candidata específica for rejeitada por erro de marcação (`markup`/`style`), convertê-la localmente em nó `{ kind: 'narrative', text: sliceOriginal }` (ou renderizar o trecho em `<NarrativeText>` com aviso discreto por ilha), **preservando as demais ilhas válidas e a formatação Markdown da narrativa**! Reservar o `<pre>` apenas para o modo explícito `"Ver original"` ou falha catastrófica de orçamento global (`limit`/`timeout`).
  2. **Restringir gatilho de blocos candidatos** às tags de bloco reais (e futuramente `<style>` de painel), ignorando blocos indentados por 4 espaços (CommonMark) e blockquotes protegidos, e não penalizar `<char>`/`<System>` como se fossem HTML quebrado.
  3. **Tolerar `<tbody>` implícito ou normalizar na árvore** (quando `<tr>` é filho direto de `<table>`, envolver em `tbody` válido no AST em vez de tratar fixture inofensivo como hostil).

---

## 4. Complexidade Desnecessária e Oportunidades de Simplificação

1. **Dupla validação redundante `parseFragment(serialize(part.root))` no fluxo `Shadow DOM` (`parse.ts:71-74`) [Média — PROBLEMA COMPROVADO]:**
   - `parse.ts:71-74` executa `serialize(part.root)` e `parseFragment(...)` + comparação profunda via `JSON.stringify(normalized(...))` **em toda execução**, mesmo quando o adaptador é `shadow` (que jamais usa `serialize()` e constrói nós via `createElement` + `createTextNode`).
   - Isso dobra o trabalho no Worker sem ganho algum para o `Shadow DOM`. Se ambos os adaptadores precisarem coexistir apenas no experimento, a verificação de *roundtrip* deveria ocorrer apenas quando `frame` consumir `serialize()` — ou em testes unitários/CI, não no caminho quente de produção do `Shadow DOM`.
2. **Remapeamento global de classes `c0, c1...` (`model.ts:37-40`, `parse.ts:55`) [Média — PROBLEMA COMPROVADO]:**
   - `parse.ts:55` cria um único `classes = new Map()` por mensagem, renomeando todas as classes do autor para `c0`, `c1`, etc. na ordem de aparição.
   - Em `Shadow DOM` (e mesmo em `iframe` por ilha), **o escopo de classes já é isolado por ilha**. Renomear classes para `c0, c1` cria acoplamento frágil quando chegar o CSS na `OBS-014.3B.4` e quebra seletores de atributo como `[class*="hp"]` ou `[class^="tab-"]` muito usados em cards. Basta validar o formato seguro dos identificadores (`/^[a-zA-Z_-][\w-]{0,63}$/`) e bloquear prefixos reservados internos (`obs-`).
3. **Caixa de contenção fixa (`Story panel` + `Expand` + `max-height: 22rem`) sobre TODAS as ilhas (`Panels.tsx:47-63`, `panels.css:3-11`) [Média-Alta — PROBLEMA COMPROVADO]:**
   - Envolver um simples `<meter>` ou banner de 2 linhas em uma `<section class="semanticPanel">` com borda, rótulo `"Painel da história"` e botão `Expandir` polui visualmente a conversa e contraria o princípio de usabilidade do `AGENTS.md` (componentes nativos discretos sem burocracia visual).
   - Em `Shadow DOM`, a altura padrão deve ser natural (`auto`), exibindo controle de expandir/recolher **apenas** quando o conteúdo ultrapassar um limiar opcional confortável de leitura ou quando o usuário solicitar.
4. **Bug de foco/scroll no botão inferior `Collapse` (`Panels.tsx:51-61`) [Baixa-Média — PROBLEMA COMPROVADO]:**
   - Ao clicar no botão inferior `Collapse` (linha 61), `toggle()` (linhas 51–56) chama `anchor.focus()` e `anchor.scrollIntoView()` **antes** de `setExpanded(!expanded)`. Quando a altura do painel encolhe após o re-render do React, a posição relativa do `<header>` na viewport pode mudar depois do `scrollIntoView`. O ajuste de scroll deve ocorrer *após* o commit da mudança de estado (via `useLayoutEffect`), não antes.

---

## 5. Qualidade e Cobertura dos Testes Existentes

Os números reportados (530 testes unitários e 108 testes de navegador, dos quais 50 unitários + 4 execuções de `semantic.spec.ts` são específicos desta entrega) demonstram disciplina de automação, **mas há lacunas críticas de cobertura que mascaram os bugs encontrados nesta revisão**:

| Aspecto | O que é testado hoje | Lacunas Comprovadas (`semantic.test.ts` / `semantic.spec.ts`) |
| :--- | :--- | :--- |
| **Falsos positivos de prosa & Markdown** | `semantic.test.ts:8-20` testa apenas backtick inline, `\` escape e cerca ` ```html ` explícita. | **Não testa** prosa com `<char>`, `<br>`, `<System>`, blocos indentados com 4 espaços (`    <div>`), blockquotes com cercas (`> \`\`\``), `<div>` seguido de texto na mesma linha, nem falha isolada de 1 ilha preservando a outra ilha da mesma mensagem. |
| **Cache LRU e expiração seletiva** | `semantic.test.ts:44-68, 76-129` testa 100 ciclos de um único item e expiração de 1 item por vez. | **Não testa** múltiplos jobs simultâneos quando *apenas um* expira (teria detectado o wipe global de `this.invalidate`), **não testa** ordem LRU vs FIFO, **não testa** >12 seleções simultâneas, e **não testa** `visibilitychange` indo de `hidden=true` para `hidden=false` (retorno à aba). |
| **Shadow DOM & Cascata/Containment** | `semantic.spec.ts:103-163` testa árvore DOM idêntica, `<details>`, scroll, zoom 2×, foco e `hostile[]`. | Não testa **nenhum CSS de autor** (fora de escopo na 3B.3B), logo não valida proteção contra `position: fixed`, `z-index`, `url()` escapado ou herança `:host`. No `frame`, `test/browser/semantic.spec.ts:148` usa `Emulation.setPageScaleFactor` (zoom visual tipo pinça mobile, não reflow de zoom desktop `Ctrl + +`). |
| **Acessibilidade (A11y)** | Foco básico via `Tab`/`Enter` nos botões de painel e `<summary>`. | Sem validação real em leitores de tela (NVDA/Narrator), sem verificação de `aria-live` excessivo ou navegação dentro de `iframe` em leitores de tela Windows. |
| **Escala real e mobile físico** | `rows` de 1.000 itens com *swap* em lotes de 12 (`semantic.spec.ts:170-178`). | Não mede uso de memória (`JSHeapUsedSize` / processos de frame no Chromium), não testa 100+ mensagens montadas em scroll contínuo, nem roda em SoC mobile ARM real (apenas viewport `320px` com `hasTouch: true` em desktop Ryzen 5 5600X). |

---

## 6. Validade da Metodologia de Comparação de Desempenho (`Shadow` 3,8–3,9× mais rápido que `iframe`)

### Diagnóstico Crítico (`probe.tsx:23-35`, `semantic.spec.ts:170-179`, `OBS-014.3B.3B-report.md:18-27`) — **[PROBLEMA COMPROVADO]**

A conclusão direcional (*Shadow DOM é substancialmente mais rápido e ergonômico que iframes por ilha*) é verdadeira, **mas as métricas específicas da tabela apresentam distorções metodológicas importantes**:

1. **`Mount cold / warm` subestima o custo real do `iframe` (`probe.tsx:31-34`):**
   - `mount = performance.now() - parsed` mede apenas o tempo síncrono do `flushSync` que executa `frame.srcdoc = ...` e insere o elemento `<iframe>` no DOM. **O parse assíncrono do `srcdoc`, criação do contexto de navegação isolado, layout interno e paint do `iframe` acontecem depois do retorno de `show()`** — fato que o próprio relatório honestamente registra na linha 18 (*"Mount ends at host layout and excludes asynchronous frame completion"*).
   - Comparar `Mount warm: 2.9 ms (Shadow)` vs `4.0 ms (Frame)` subestima dramaticamente a diferença real até o *first paint* do conteúdo.
2. **A métrica `Six windows` (`320 ms` vs `1218 ms`, ~3,8×) é mais representativa, porém mistura sobrecarga do Playwright:**
   - O laço em `semantic.spec.ts:172-178` faz 6 chamadas `show(batch)` × 12 linhas × 2 ilhas = 144 montagens sequenciais intercaladas com *roundtrips* IPC do Playwright (`toHaveCount(24)` + `target(23).locator('summary').toBeAttached()`).
   - A vantagem de ~3,8–3,9× reflete o custo real do Chromium de instanciar 144 documentos `srcdoc` + contextos de frame contra 144 `ShadowRoot`s síncronos, mas **não isola**: (a) custo de memória residente quando 50–100 painéis coexistem no scroll, (b) tempo de recálculo de estilo (*Recalculate Style*) quando houver CSS de autor na `OBS-014.3B.4`, e (c) impacto em CPU mobile fraca (Cortex-A55/Snapdragon de entrada), onde criar dezenas de *browsing contexts* de `iframe` agrava muito mais a latência de *scrolling* do que em um Ryzen 5 5600X.

**Recomendação metodológica para a `OBS-014.3B.4`:** Medir `requestAnimationFrame` duplo pós-`srcdoc` `load` (para o custo real de frame pronto), `performance.measureUserAgentSpecificMemory()` / CDP `Memory.getDOMCounters` (para contagem de documentos/nós/memória com 100 ilhas montadas) e tempo de *Recalculate Style* sob CSS complexo com variáveis e animações.

---

## 7. Solução Prática para o Bloqueio de Validação de Rede (Especialmente no Windows 11)

Na `OBS-014.3B.3B`, a tarefa ficou **BLOCKED** corretamente (`OBS-014.3B.3B-report.md:35-36`) porque:
- `--host-resolver-rules` + `--proxy-server` + `--log-net-log` são mecanismos **internos do próprio Chromium**; se houver bug no Chromium, UDP direto, IP literal ou *bypass* de proxy, o próprio observado estaria avaliando a si mesmo.
- Como visto em `OBS-014.3B.3B-report.md:35`, o startup do Chromium ainda emitiu um *probe* UDP IPv6 antes de abrir a página de teste.

### Soluções Práticas e Independentes no Windows 11 (em ordem de viabilidade e rigor)

1. **Caminho A — WSL2 (Ubuntu) com Namespace de Rede Isolado no Kernel (`unshare -rn`) [RECOMENDADO — Rigor Máximo, Custo Zero]:**
   - O Windows 11 inclui suporte nativo ao WSL2 (kernel Linux real).
   - Executar o Playwright Chromium dentro de um *network namespace* sem interface física:
     ```bash
     unshare -r -n bash -c 'ip link set lo up && pnpm exec playwright test test/browser/semantic.spec.ts'
     ```
   - **Por que resolve definitivamente:** Nesse namespace existe **apenas a interface de loopback `lo` (`127.0.0.1`)**. Não há placa de rede, rota default (`0.0.0.0/0`), IPv6 externo nem `/etc/resolv.conf` alcançável. É fisicamente impossível no nível do kernel qualquer socket TCP, UDP, DNS, DoH, QUIC ou raw socket sair para a internet ou LAN. Pode-se ainda capturar `tcpdump -i any -w capture.pcap` dentro do namespace durante todo o teste e anexar a contagem de pacotes não-loopback (= 0) como evidência independente!

2. **Caminho B — Firewall WFP por Processo + `pktmon` Nativo do Windows 11 (Sem WSL2) [Nativo Win11]:**
   - Se a verificação precisar rodar estritamente no binário Windows (`chrome.exe` / `node.exe` do Win11):
     1. **Bloqueio de Kernel (Windows Filtering Platform / Firewall):** Criar regras temporárias de saída no PowerShell elevando uma cópia dedicada de trabalho (ou regra específica ao executável `playwright/chromium-.../chrome.exe`) bloqueando **todo tráfego de saída** exceto `127.0.0.1/8` e `::1/128` (e desabilitando regras genéricas que liberem mDNS/Chrome para esse perfil ou usando `Block` explícito, já que regras de bloqueio no Windows Firewall têm precedência sobre regras de permissão!).
     2. **Observação Independente no Kernel (`pktmon` nativo do Windows 11):**
        ```powershell
        pktmon filter add -p 53   # DNS UDP/TCP
        pktmon filter add -t TCP
        pktmon filter add -t UDP
        pktmon start --capture --pkt-size 128 --comp nics --file C:\temp\obs-net.etl
        # ... executar suíte ...
        pktmon stop
        pktmon etl2txt C:\temp\obs-net.etl --out C:\temp\obs-net.txt
        ```
        Separar a janela temporal do teste (marcando timestamp exato após `page.goto(origin)` ou filtrando tráfego não-loopback nas NICs físicas `--comp nics`), comprovando zero pacotes saindo pelas interfaces de rede reais.

3. **Caminho C — Windows Sandbox (`.wsb`) com `<Networking>Disable</Networking>` [Windows 11 Pro/Enterprise]:**
   - Criar um arquivo `obs-verify.wsb` com `<Networking>Disable</Networking>` e `<MappedFolder>` apontando somente-leitura para o repositório buildado (`node-win-x64` + browsers cacheados). A VM efêmera sobe literalmente **sem adaptador de rede virtual**. Zero configuração de firewall, 100% reproduzível e isolada do host.

**Resumo prático:** Adotar **WSL2 `unshare -r -n` + `tcpdump`** no pipeline de verificação local (ou **Windows Sandbox / `New-NetFirewallRule` + `pktmon --comp nics`** se exigir executável Win32) elimina o bloqueio em minutos com prova independente de sistema operacional.

---

## 8. Viabilidade do `Shadow DOM` como Backend Principal para Interfaces Passivas

**Veredicto: Sim — é o backend principal mais viável e aderente à visão do produto, desde que mantida uma fronteira clara com o Tier 2 (`iframe` dedicado).**

- **Evidências a favor (confirmadas na `OBS-014.3B.3B`):**
  1. **Altura natural e ausência de scroll duplo:** `semantic.spec.ts:118-120` provou crescimento orgânico de `18 px` para `478 px` ao abrir o `<details>` no `Shadow DOM`, enquanto o `iframe` ficou preso na altura fixa de `176 px` até clique manual em `Expand` (`640 px`).
  2. **Desempenho ~3,8× superior em trocas de janela** e preservação natural da narrativa no `<NarrativeText>` React (tipografia, seleção contínua, busca `Ctrl+F` na página e leitores de tela sem barreira de frame).
  3. **Isolamento de seletores e estados passivos:** Cada ilha isola `id`, `name` e `for`, viabilizando abas CSS (`:checked`) e variáveis `--*` sem colisão entre mensagens.
- **Condições e Limites Obrigatórios (onde `Shadow DOM` NÃO basta):**
  1. **Sem folha `:host` interna, o isolamento visual é incompleto** (falha atual do protótipo).
  2. **Não oferece barreira de execução JS nem origem opaca:** Portanto, jamais deve executar `<script>`, atributos `on*`, `<svg>` não sanitizado com `<script>`/`<foreignObject>`, nem URLs arbitrárias sem política rígida.
  3. **Extensões ativas do SillyTavern (`JS-Slash-Runner`, `MVU`, scripts arbitrários)** exigirão um **Tier 2** em `iframe` hospedado em origem sandbox dedicada (`sandbox="allow-scripts"` sem `allow-same-origin` + `ResizeObserver` via `postMessage`), nunca dentro do `Shadow DOM`.

---

## 9. Melhor Estratégia para Suportar CSS Moderno na `OBS-014.3B.4`

O objetivo do produto (`CSS_COMPATIBILITY_POLICY.md` e `PRODUCT_COMPATIBILITY_PRINCIPLES.md`) exige suportar amplamente presets modernos do SillyTavern (`grid`, `flex`, `clamp()`, `oklch()`, `color-mix()`, `--vars`, `@media`, `@container`, `@keyframes`, `::before`/`::after`, `:checked`, `:has()`, `:nth-child()`), **sem listas manuais restritivas de propriedades ou limites cosméticos (`0–32px`, `6 tracks`)**.

### Arquitetura Recomendada em 4 Passos para a `OBS-014.3B.4`

1. **Não manter allowlist manual de propriedades CSS:** Deixar o próprio motor CSSOM do navegador (`CSSStyleSheet.replaceSync()` / `CSSStyleDeclaration`) validar sintaxe de propriedades modernas e descartar propriedades desconhecidas conforme a especificação W3C.
2. **Focar o sanitizador estritamente nos 5 vetores reais de risco:**
   - **Exfiltração/Rede:** Bloquear por padrão `@import`, `@font-face`, `@namespace` e qualquer função/valor `<url-token>` ou `<function-token>` cuja forma normalizada (após decodificar escapes `\75rl` e remover comentários `/*...*/`) seja `url`, `src`, `image`, `image-set`, `-webkit-image-set`, `cross-fade`, `element`, `-moz-element`. *(Futuramente, o gancho para imagens locais autorizadas entrará exclusivamente aqui.)*
   - **Evasão visual / *UI Spoofing*:** `:host` com `contain: layout paint style; transform: translateZ(0);` e normalização opcional de `position: fixed` -> `position: absolute` (ou contenção absoluta dentro da ilha via `transform` no `:host`), impedindo cobertura da barra de envio/configurações do Obsidian.
   - **Explosão de `var()` (*Billion Laughs CSS*):** Permitir `--*` e `var()`, mas impor limites quantitativos razoáveis (ex.: número máximo de declarações `--*`, máximo de chamadas `var()` por valor, profundidade/detecção de ciclos entre variáveis) e teto de tamanho em bytes por folha.
   - **Sobrecarga de GPU / Acessibilidade:** Respeitar `@media (prefers-reduced-motion: reduce)` pausando animações infinitas no estilo base e limitar raios absurdos apenas se necessário (ex.: `blur(>200px)`), sem capar efeitos normais.
   - **Escopo semântico de raiz:** Reescrever seletores de raiz do autor (`html`, `body`, `:root`) para `:host` dentro da árvore de seletores, permitindo que temas de cartões (`:root { --accent: ... }`) funcionem perfeitamente dentro da ilha.
3. **Extrair `<style>` do autor no nível da mensagem (não só dentro de `<div>`):** Presets e Regex do SillyTavern colocam frequentemente `<style>...</style>` antes ou depois dos blocos HTML na mesma mensagem. O parser deve associar blocos `<style>` da mensagem à(s) ilha(s) daquela mensagem (sem renderizar um card vazio para o `<style>`).
4. **Suportar `style="..."` inline sem abrir `'unsafe-inline'` na CSP:** Tratar atributos `style="..."` validando cada declaração no Worker e aplicando com preservação real da cascata (detalhado na Seção 11).

---

## 10. Comparação Técnica: `CSSTree` vs `PostCSS` vs Parser/Tokenizador Customizado

### Autocrítica Importante
Em `HYDROGEN_ARCHITECTURE_REVIEW.md`, recomendamos um *"Tokenizador/Filtro léxico CSS Level 3 em TypeScript (~350–500 linhas, zero dependência)"*. Reavaliando essa posição frente à amplitude de CSS moderno exigida na `OBS-014.3B.4` (`@container`, `@layer`, `@supports`, `:has()`, `:is()`, `color-mix()`, escapes `\XX` e recuperação de erros em declarações complexas):

- **Um parser customizado à mão é fácil de começar, mas traiçoeiro na borda da especificação W3C CSS Syntax Level 3.** Erros sutis em strings não fechadas, comentários dentro de tokens, parênteses balanceados em `calc()`, funções aninhadas, `@keyframes` com porcentagens ou escapes Unicode (`\000075rl`) podem gerar **divergência de parsing** (*parser differential*) entre o nosso filtro em TypeScript e o parser C++ (Blink) dentro de `CSSStyleSheet.replaceSync()`.

A tabela abaixo compara objetivamente as três opções (incluindo observação sobre `lightningcss`, já presente nas dependências de build conforme `implementation/docs/DEPENDENCIES.md:94-95`):

| Critério | **CSSTree (`css-tree`)** | **PostCSS (`postcss` + plugins)** | **Tokenizador/Parser Customizado** |
| :--- | :--- | :--- | :--- |
| **Grafo e Peso no Browser** | **1 pacote principal** (`css-tree`, ~50 KB gzip; + `mdn-data` interno empacotado, MIT). Zero ferramentas CLI. | **Pesado e fragmentado (~8 pacotes):** `postcss` (`8.5.34` já existe no lockfile de dev, `DEPENDENCIES.md:118`), `picocolors`, `source-map-js`, `postcss-selector-parser`, `postcss-value-parser`. | **Zero bytes de dependência externa** (~6–10 KB gzip), zero grafo de supply chain. |
| **Conformidade W3C CSS Syntax** | **Alta:** Implementa CSS Syntax Level 3 completo (AST para `@rules`, seletores, declarações e *Raw/Value* nodes), com *walk* e *generate* nativos na mesma biblioteca. | **Parcial no core:** `postcss` em si entende apenas estrutura básica (regras/declarações); seletores e valores exigem plugins separados (`postcss-selector-parser`, `postcss-value-parser`). | **Média/Frágil:** Risco real de *parser differentials* com Blink em casos extremos de recuperação de erro e escapes. |
| **Reescrita de Seletores (`html`/`body`/`:root` → `:host`)** | **Nativa e estrutural** via AST de `Selector` (`TypeSelector`, `PseudoClassSelector`), sem regex frágil sobre strings de seletores complexos como `:is(body, .x)`. | Exige adicionar `postcss-selector-parser` (histórico recente de avisos de complexidade quadrática/recursão). | Exige escrever um parser de seletores completo (fácil errar com `[attr="body"]`, `:has(body > div)`). |
| **Detecção de `url()` e escapes (`\75rl`)** | Tokeniza/decodifica segundo a spec W3C; `walk` encontra qualquer `Url` ou `Function` node em qualquer profundidade (incluindo dentro de `@supports`, `@media`, `var()` fallbacks). | Exige combinar `postcss-value-parser` + decodificação manual de escapes no nome de at-rules/funções. | Tokenizador CSS Syntax Level 3 decodifica escapes antes da comparação, mas exige testes exaustivos de *fuzzing*. |
| **Suporte a CSS Moderno (`@container`, `@layer`, `:has()`)** | Suporta sintaxe moderna no modo estrutural; propriedades desconhecidas ou novas funções passam preservadas sem exigir atualização de dicionário de propriedades (desativando `parseValue` rígido quando desejado). | Bom, pois é agnóstico a nomes de propriedades, mas carrega `source-map-js` inútil no Worker. | Bom para valores não-inspecionados, ruim para seletores complexos. |
| **Segurança / Risco de DoS** | Parse em O(n) na maior parte dos casos, porém exige proteção de profundidade/orçamento e Worker com `terminate()` em 100 ms (já existente!). | `postcss-selector-parser` teve vulnerabilidades de complexidade quadrática; Worker mitiga travamento, não peso de bundle. | O(n) estrito controlável, mas risco de *bypass* lógico por erro de gramática é maior que o risco de DoS (já mitigado pelo Worker!). |

*(Nota sobre `lightningcss`: Embora `lightningcss@1.33.0` apareça em `DEPENDENCIES.md:94-95` no build Vite/Tailwind, no browser exige a versão WASM, que esbarra na CSP atual `default-src 'self'` sem `'wasm-unsafe-eval'` e traz binário nativo/WASM mais pesado de auditar para execução com entrada não confiável.)*

### Recomendação para `OBS-014.3B.4`
**Preferir `css-tree` (CSSTree) no Web Worker sobre `PostCSS` e sobre parser customizado do zero**, pelas seguintes razões técnicas:
1. Em segurança, **evitar *parser differentials*** entre o sanitizador e o motor do navegador vale muito mais do que economizar ~45 KB gzip em um Worker **carregado de forma lazy**.
2. `CSSTree` entrega lexer W3C + AST completo de regras, `@rules`, seletores e valores em **um único pacote MIT**, eliminando o grafo de 8 pacotes do `PostCSS` e eliminando a necessidade de escrever um parser de seletores em TS para reescrever `:root`/`body`/`html` -> `:host` com segurança.
3. Deve ser configurado com orçamento explícito de entrada/nós, `parseAtrulePrelude`/`parseRulePrelude` protegidos e fallback fechado em caso de erro de parse, rodando dentro do mesmo Web Worker matável em 100 ms. *(Se houver restrição rígida de governança para adicionar `css-tree`, um tokenizador Level 3 próprio bem fuzzeado continua viável como plano B, porém com maior custo de manutenção e menor cobertura de seletores aninhados).*

---

## 11. `adoptedStyleSheets`, CSP, Contenção Visual e Preservação da Cascata CSS

### 11.1 `adoptedStyleSheets` e CSP (`default-src 'self'`)
- Criar `const sheet = new CSSStyleSheet(); sheet.replaceSync(safeCss)` e atribuir `shadowRoot.adoptedStyleSheets = [BASE_HOST_SHEET, authorSheet]` é **CSSOM puro**.
- Funciona sob `default-src 'self'` (`apps/server/src/http.ts`) **sem `'unsafe-inline'`, sem `'nonce-...'` dinâmico no HTML e sem alterar o servidor HTTP**.
- **`BASE_HOST_SHEET` singleton:** Uma única instância de `CSSStyleSheet` compartilhada por todas as ilhas da página reduz custo de memória e parse do estilo base a O(1).

### 11.2 Contenção Visual em Ilhas
Para que estilos de autor modernos não comprometam o aplicativo host nem quebrem no mobile `320px`:
- Na `BASE_HOST_SHEET` dentro do `ShadowRoot`:
  ```css
  :host {
    all: initial;
    display: block;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    contain: layout paint style;
    transform: translateZ(0);
    overflow-wrap: anywhere;
    /* Reintrodução dos tokens de tema e tipografia do Obsidian */
  }
  ```
- `contain: layout paint style` + `transform: translateZ(0)` no `:host` **prende `position: fixed` e cria um *stacking context* fechado** no Chromium/Firefox/Safari: nenhum `z-index: 999999` nem overlay em tela cheia vaza para cima do header, menu ou caixa de envio do Obsidian.
- Ainda assim, recomenda-se que o sanitizador **normalize ou limite `position: fixed` dentro de uma ilha para `absolute`** (ou deixe contido pelo `:host`), pois um elemento `fixed` dentro de um card que rola no feed costuma ser erro de autor ou tentativa de sobreposição visual dentro do próprio card.

### 11.3 Correção Crítica sobre Preservação da Cascata CSS (`style="..."` vs Folha do Autor) — **[PROBLEMA COMPROVADO na revisão anterior]**

Na revisão anterior (`HYDROGEN_ARCHITECTURE_REVIEW.md:328-332`), sugerimos extrair `style="width: 75%"` para classes sintéticas `.obs-i-0 { width: 75%; }` anexadas ao final do `cssText` adotado. **Isso contém uma falha sutil de cascata CSS:**

- **O problema:** No HTML real, `style="..."` inline tem **especificidade superior a qualquer seletor de ID ou classe** (`#hud .progress-fill { width: 0%; }`). Ao transformar `style="width: 75%"` em `.obs-i-0` (especificidade `(0,1,0)`), qualquer regra com `#id` ou duas classes `.hud .progress-fill` (`(0,2,0)`) **vence `.obs-i-0`**, quebrando barras dinâmicas e cores injetadas por Regex!
- **As duas soluções corretas:**
  1. **Opção A — CSSOM direto no elemento (`element.style.setProperty`) [PREFERÍVEL se confirmado sob a CSP exata]:**
     - No Worker, o valor do atributo `style="..."` passa pelo mesmo sanitizador CSS (bloqueando `url()`, escapes, limites de `var()`), retornando pares validados `Array<{ prop: string; value: string; important: boolean }>`.
     - Na construção DOM no host (`Panels.tsx`), em vez de `element.setAttribute('style', ...)` (que viola `style-src 'self'` / `style-src-attr 'none'`), aplica-se `element.style.setProperty(prop, value, important ? 'important' : '')`.
     - **Vantagens:** Preserva **100% da cascata nativa do HTML** (especificidade inline `(1,0,0,0)` + comportamento exato de `!important`), evita poluição do `adoptedStyleSheets` com centenas de `.obs-i-N` e não precisa de reescrita de seletores.
     - *Nota de verificação:* Confirmar em um único teste Playwright sob o cabeçalho exato `default-src 'self'` do servidor que `el.style.setProperty(...)` não dispara violação de `style-src-attr` no Chromium alvo (`159.x`). (A especificação CSP Level 3 isenta mutações CSSOM, bloqueando apenas atributos HTML inline).
  2. **Opção B — Cascata via `@layer` (caso qualquer política restritiva futura exija zero `el.style`):**
     - Declarar na folha da ilha `@layer obs-base, obs-inline-important, obs-author;`
     - Regras do `<style>` do autor vão dentro de `@layer obs-author { ... }` (com eventuais `@layer` do autor virando subcamadas `obs-author.<nome>`).
     - Declarações **normais** de `style="..."` vão em classes `.obs-i-N` **fora de `@layer`** (no CSS, estilos não-em-camada vencem qualquer `@layer`, inclusive `#id`!).
     - Declarações **`!important`** de `style="..."` vão em `@layer obs-inline-important` (em CSS `@layer`, a ordem de `!important` se inverte: camadas anteriores vencem camadas posteriores, logo `obs-inline-important !important` vence `obs-author !important`!).

Com a Opção A (ou B como contingência), a equivalência da cascata CSS fica 100% preservada sem enfraquecer a CSP.

---

## 12. Compatibilidade Futura com Interfaces Complexas do SillyTavern

Para atingir a visão de superar o SillyTavern em compatibilidade, desempenho e usabilidade sem burocracia:

| Recurso Comum no SillyTavern | Estado na `OBS-014.3B.3B` | Caminho Recomendado (`OBS-014.3B.4`+) |
| :--- | :--- | :--- |
| **`<style>` fora de `<div>` (no topo/fim da mensagem)** | Rejeitado (`tagName` bloqueia `style`). | Extrair blocos `<style>` da mensagem no Worker, sanitizar e aplicar na `adoptedStyleSheets` das ilhas daquela mensagem. |
| **Atributos `style="..."` dinâmicos (barras, cores Regex)** | Rejeitado (`'style'`). | Validar no Worker e aplicar via `el.style.setProperty` (ou `@layer` fallback). |
| **Abas CSS puras (`<input type="radio"\|"checkbox">` + `<label for>` + `:checked`)** | Rejeitado (`input`, `label`, `id`, `for`, `name` bloqueados). | Liberar na `OBS-014.3B.4` exclusivamente `type="radio"\|"checkbox"` (sem `<form>`, já bloqueado pela tag e por `form-action 'none'`), isolados naturalmente pelo `ShadowRoot`. |
| **Markdown inline dentro de HTML (`<div>**Negrito**</div>`)** | Renderizado como asteriscos literais `**Negrito**`. | Aplicar formatador inline seguro (negrito/itálico/código inline, sem reabrir parsing HTML) nos nós de texto de containers textuais (`div`, `p`, `span`, `td`, `th`, `li`, `summary`), exceto `<pre>`/`<code>`. |
| **Limites e tags estruturais comuns (`<table><tr>` sem `<tbody>`, `<br>`, `<hr>`, `<blockquote>`, `<figure>`, `<figcaption>`)** | `<br>`, `<hr>`, `figure`, `tbody` implícito rejeitados; `limits.rows = 20`, `islands = 8`, `input = 32 KiB` baixos. | Ampliar allowlist semântica segura (tratando *void elements* corretamente), aceitar `<tr>` direto em `<table>` e calibrar limites com folga real para cards/inventários longos (ex.: `input >= 128 KiB`, `depth >= 24`, `rows >= 100`), mantendo proteção contra DoS pelo watchdog de 100 ms. |
| **Imagens de personagens / assets locais (`<img src="...">`, `url(...)`)** | Bloqueado. | Etapa futura dedicada com reescrita estrita para ativos locais autorizados (`/api/character-assets/...`) ou `data:image/(png\|webp\|jpeg)` sem SVG arbitrário e sem rede externa. |
| **Cards ativos (`JS-Slash-Runner`, `MVU`, scripts inline, botões com lógica)** | Bloqueado (`'markup'`), sem fallback diferenciado de widget. | **Tier 2** futuro: `iframe` em origem sandbox dedicada (`sandbox="allow-scripts"` sem `allow-same-origin` + ponte `postMessage` de intenções `PanelActionIntent` + `ResizeObserver`), nunca misturando scripts no `Shadow DOM`. |

---

## Plano Objetivo de Correções Imediatas Antes / No Início da `OBS-014.3B.4`

1. **Corrigir `ProjectionWindow` (`controller.ts`) [Prioridade 1]:** Trocar `this.invalidate` nos timers por expiração granular por chave/job; no `visibilitychange`, só suspender/limpar quando `document.hidden === true` (ou revalidar em lote ao voltar); trocar cache FIFO por **LRU real** com chave baseada em hash do texto de exibição + versão de política (desacoplada de `expires`/`revision`).
2. **Corrigir degradação atômica e `candidates()` (`model.ts`, `parse.ts`, `Panels.tsx`) [Prioridade 1]:** Impedir que `<texto>` em prosa ou código indentado derrube a mensagem inteira para `<pre>`; fazer fallback localizado por ilha preservando a narrativa Markdown e demais painéis.
3. **Ajustar ergonomia do `Shadow DOM` (`Panels.tsx`, `panels.css`) [Prioridade 2]:** Instalar `:host` base stylesheet dentro da `ShadowRoot` (`all: initial`, `contain: layout paint style`, `transform: translateZ(0)`), remover a obrigatoriedade de caixa com `max-height: 22rem` e cabeçalho `"Story panel"` em toda micro-ilha, e corrigir o ajuste de foco/scroll no `Collapse` pós-render.
4. **Desbloquear validação de rede em nível de SO [Prioridade 1]:** Executar `semantic.spec.ts` dentro de **WSL2 `unshare -r -n` + `tcpdump`** (ou **Windows Sandbox `.wsb` / Firewall WFP + `pktmon --comp nics`** no Windows 11) para encerrar o status `BLOCKED` com prova independente de kernel.
5. **Adotar `css-tree` + `adoptedStyleSheets` + `el.style.setProperty` na `OBS-014.3B.4` [Prioridade 2]:** Garantir conformidade W3C CSS Level 3, proteção contra os 5 vetores reais e preservação fiel da cascata CSS sem nonces nem listas artificiais de propriedades.

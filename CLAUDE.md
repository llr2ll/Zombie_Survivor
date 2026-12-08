# CLAUDE.md — memória do projeto

Leia este arquivo inteiro antes de mexer em qualquer coisa. **Atualize-o em todo PR** (mapa de pastas, fatos, histórico).

## O jogo
Survivor de zumbis cooperativo, até 4 jogadores, no navegador. O PC/TV roda tudo; celulares viram controle (estilo Jackbox).
JavaScript (ES Modules) + Three.js 0.184 + Vite. Tudo procedural: nenhum arquivo de modelo 3D nem de som.
O `README.md` descreve cada sistema em detalhe. Para o dono, a explicação leiga está em `docs/COMO-FUNCIONA.md`.

## Quem é o dono e como falar com ele
- Não lê código. Todo o código foi escrito por IA. Ele testa jogando.
- Português do Brasil, frases curtas, sem jargão. Termo técnico → explique em uma frase.
- Testa no GitHub Codespaces com `npm start` (relay na porta 8080 + Vite na 5173, juntos), celulares como controle.
- **Antes de qualquer etapa que altere arquivos**: diga em até 5 linhas o que vai mudar e espere o "ok".
- Toda mudança chega como pull request em `llr2ll/Zombie_Survivor` (antes `llr2ll/Game`; o GitHub redireciona o nome antigo). **Nunca** faça push direto na `main`.
- Na dúvida entre abordagens: pergunte com opções e marque sua recomendação.

## Como rodar
```bash
npm install
npm start        # relay WebSocket (porta 8080; muda com PORT=...) + jogo (porta 5173) juntos; Ctrl+C para os dois
npm run server   # só o relay
npm run dev      # só o jogo
npm run build    # gera dist/ (para hospedar)
```
Endereço do servidor da sala no navegador (`RelayURL` em `src/engine/net/link.js`): `VITE_WS_URL` se existir; no `npm run dev`, o mesmo endereço
da página + `/ws` (o Vite repassa para `localhost:8080`, ou `PORT`: `server.proxy` em `vite.config.js`; no Codespaces só a porta 5173 precisa estar
aberta); na versão compilada, `ws(s)://<mesmo host>:8080`.
Celular e tela conversam **direto** (WebRTC); o servidor só apresenta os dois e é o plano B (detalhes em "Fatos": Conexão direta).
Deploy passo a passo em `docs/DEPLOY.md`.

## Como testar
- `npm run check` — ~25 s, sem navegador. Rodar SEMPRE antes de abrir PR. Quatro verificações:
  1. **Camadas:** imports só descem (`games/<jogo>` → `shared` → `engine`); um jogo não importa outro; import para arquivo inexistente falha.
  2. **Mundo:** gera 515 chunks + nomes sem desenhar (via Vite) e compara o hash com `scripts/world-fingerprint.txt`.
     Se o mundo mudar sem querer, falha. Mudança de propósito (precisa de OK do dono): `npm run check -- --update-world`.
  3. **Caches:** gera um trecho de novo com os limites dos caches encolhidos (x0, x0,004, x0,02), esquecendo antes de cada chunk;
     tem de dar igual. Pega cache que guarda estado ou caches ligados esquecidos separados (testado: acusa o erro).
  4. **Jogo (replay):** `scripts/sim.mjs` joga 100 s com 4 jogadores (uma classe cada) com sorteio e relógio fixos e compara o hash com
     `scripts/sim-fingerprint.txt` (o relógio do dia anda das 16h48 até as 4h48; quadro 600: o 4º jogador revista e desmonta um móvel; quadro 761: põe o rádio; quadro 1000: o 3º jogador cai e o 2º levanta; quadro 1300: o 1º cai sem ajuda e fica fora; quem sobe de nível escolhe uma carta; quadro 1700, à noite: barrica e reforça uma porta; à noite o cerco manda zumbis para a base). **PR de organização tem de dar igual.** PR que muda a jogabilidade de propósito: `npm run check -- --update-sim`
     e dizer isso na descrição. Detalhes que importam: roda em processo novo; só sorteios feitos por código de `src/` entram na sequência fixa
     (o Vite e o Three.js também sorteiam, e isso mudaria com a ordem dos arquivos). `SIM_TRACE=arquivo node scripts/sim.mjs` grava o rastro
     quadro a quadro para achar onde dois replays se separam.
- `npm run smoke` — teste automático (~3 min). Compila o jogo, sobe relay **8099** e página **5199** (não briga com o dev/server do dono),
  abre no Chromium sem tela, entra 1 teclado (aperta W: entra sozinho; Atirador; aperta D e A no menu) + 1 celular simulado (conexão direta:
  confere ⚡ direto na vaga e no celular; troca para Bardo com ▶ ▶) + 1 celular `?direto=0` (plano B pelo servidor: troca a classe e é tirado no ✕)
  + 1 controle de videogame de mentira (`navigator.getGamepads` trocado; entra com A, ▶ ◀ no direcional, fica Mago; cada botão fica apertado até o efeito aparecer — sem GPU um quadro pode levar segundos), confere as classes, joga 60 s (anda, atira, habilidades, carro, noite),
  aperta Esc (menu da partida; o celular mostra a pausa), pede para voltar e o celular vota SIM (2 de 3) → confere a volta ao menu. **Falha se aparecer qualquer `console.error` ou erro de página.** Capturas e log em `smoke/` (versionados: o PR mostra as capturas).
  Script: `scripts/smoke.mjs`. Sem GPU o jogo roda a 1–2 FPS → 60 s reais ≈ 6 s de jogo. Pega erro de carregar/iniciar/botões, não bugs de longo prazo.
- `docs/TESTE-MANUAL.md` — checklist de 5 min que o dono roda depois de cada PR (inclui anotar FPS). Peça para ele rodar.
- FPS real só vale na máquina do dono. Nunca tire conclusão de desempenho pelo smoke.

## Mapa de pastas (hoje)
Regra: **imports só descem** — `src/games/<jogo>` → `src/shared` → `src/engine` (verificado por `npm run check`).
`engine` não sabe que existem zumbis nem classes. `shared` = peças prontas que os 3 jogos podem usar. `games/survivor` = regras deste jogo.
```
index.html, main.css      página do jogo (tela) + HUD (pílulas, cartões, caixas de diálogo .dlg, menu #pause) → carrega src/games/survivor/main.js
public/fonts/             letras Cinzel (títulos) e Marcellus (texto) + licenças OFL (livres para jogo pago); números: 'Num' (serifada do sistema)
controller.html           página do celular (controle; mesmas cores da TV) → carrega src/engine/input/phone.js
server/server.js          servidor da sala (WebSocket): cria sala (4 letras), apresenta tela ↔ celular (rtc/ice) e é o plano B
scripts/                  smoke.mjs (teste no navegador sem tela), check.mjs (camadas, mundo, caches, replay), sim.mjs (replay), *-fingerprint.txt
smoke/                    capturas + log do último npm run smoke
docs/                     COMO-FUNCIONA (leigo), TESTE-MANUAL (checklist), GAME-DESIGN (direção criativa)
src/engine/               genérico
  core/                   events.js (avisos entre partes), loop.js (laço de desenho com THREE.Timer, dt ≤ 0,05),
                          memo.js (cache com limite para o mundo infinito)
  render/                 splitscreen.js (junta <13 m, separa >19 m; shake = tremor só nas telas perto), light.js, style.js (paleta, materiais, vento),
                          entity-shadows.js (sombras falsas), follow.js (contador de FPS), vision.js (noite escura: mapa de luz por tela)
  input/                  contract.js (contrato de input), keyboard.js (teclado+mouse), phone.js (código do celular),
                          gamepad.js (controles de videogame: Gamepad API, ids pad0…pad3)
  net/                    link.js (conexão direta WebRTC + RelayURL), host.js (tela: sala + conexões diretas), join.js (celular entra na sala)
  audio/engine.js         Web Audio: barramentos, primitivas, som posicional
  world/                  noise.js (hash/ruído), collision.js (grade de colisão), chunks.js (carrega/descarrega chunks),
                          pathing.js (desvio, A*, rota dentro de casas) — chunks.js é instância (CreateChunks)
  ui/lobby.js             menu de 4 vagas; cada aparelho entra sozinho (celular pelo QR, teclado com tecla de jogo/clique, controle com botão);
                          cada vaga escolhe uma opção com ◀ ▶ (choices vêm do jogo); setSubtitle(); [data-nojoin] = área que não faz o teclado entrar
src/shared/               peças prontas
  characters/             player.js (esqueleto/animação; p.knocked = caído por um instante), looks.js (visual), kits.js (armas + IK), player-movement.js
  creatures/zombie-model.js  humanoide articulado (12 variações), base dos zumbis; look(material), e.puff (encher o peito), e.vault (pular janela)
  worldgen/               mundo: layout.js (estradas), town.js, city-lots.js, buildings.js, buildings-registry.js (portas, andares),
                          generator.js (monta um chunk), map.js (descritor do chunk), climate.js, signs*.js, names.js, water*.js,
                          sidewalk.js (altura do chão), terrain.js, roadwear.js, props.js, poles.js, streetlights.js, house-lights.js (casas
                          acesas à noite), assets*.js …
  vehicles/               models.js (sedã, picape, jipe), vehicles.js (física, entrar/sair, atropelar)
  fx/                     effects.js, gore.js, water-fx.js (ondas e respingos)
  audio/                  sfx.js (efeitos soltos), soundscape.js (som contínuo)
src/games/survivor/       este jogo
  main.js                 liga tudo: renderer, clima, lobby, rede, teclado, loop; Wire() conecta motor ↔ mundo ↔ sons
  config/balance.js       TODOS os números ajustáveis (classes, armas, habilidades, zumbis, regras, dia), comentados em português
  config/weapons.js       nomes e ordem das armas (números vêm do balance.js)
  config/upgrades.js      nomes e textos das melhorias (J7; números no balance.js · upgrades; unlock = nível da paróquia que libera)
  config/finds.js         os 30 achados da coleção (J12a): título + 2 linhas de história
  rules/survival.js       REGRAS: jogadores (classe escolhida + anel da cor da vaga), dano, morte, vitória/derrota + resultado
  abilities/classes.js    as 4 classes e suas habilidades
  loot.js                 saque (J3): revistar/desmontar móveis, estoque do grupo, marcadores
  barricades.js           entradas: portas (J4) e janelas do térreo (J5a) — barricar/consertar/reforçar por dentro; zumbi bate até quebrar,
                          quebra o vidro e pula a janela; barrinha de vida
  base.js                 rádio (J5a): a casa onde ele está é a base (o cerco vai atrás dela)
  levels.js               XP e níveis (J7a): ganhar XP, subir de nível (luz, som, invulnerável), sortear/escolher cartas; has(p, id)
  fall.js                 queda (J6): 40 s no chão, levantar (aliado 3 s / remédio / solo sozinho), fora até o amanhecer
  save.js                 save no PC (J12a): localStorage 'paroquia-save-v1' — nível/XP da paróquia, achados, partidas
  compana.js              Santa Compaña (J11): o chefe da meia-noite da última noite (procissão, velas, Guia, marcado)
  fuel.js                 gasolina (J8): carro gasta andando, abastecer com ⛽, bomba do posto (alarme), gasolina inicial dos carros
  siege.js                cerco (J5b): conta as noites, avisos do rádio, picos da horda, vitória no amanhecer do 3º dia
  tasks.js                "parado fazendo algo" (revistar, desmontar, barricar): cancelamento, barulho por segundo, anel de progresso
  night.js                noite escura (só aparência): pinta o mapa de luz de cada tela (jogadores, lanternas, postes, casas acesas)
  bots.js                 ?bots=1..3: jogadores do computador SÓ PARA TESTE (contrato do celular; tecla B espalha/junta; só no dev)
  enemies/zombies.js      IA da horda: visão, audição, agarrão, renascer; especiais (e.kind): Berrador (J9), Labrego e Escoitador (J10)
  ui/hud.js               placar da partida: pílulas, cartão de cada jogador, mensagens em caixa (Dialog, Parts), achado, resultado, cartas da TV
  ui/pause.js             menu da partida (Esc · Start · ☰ no celular): pausa para todos, desenho dos controles, QR, votação para voltar
  ui/collection.js        tela "Coleção" no menu (botão ⭐ ou tecla C)
  ui/cercos.js            escolha do cerco no menu (◀ ▶ ou Q/E; só os liberados)
```

**Como as camadas conversam sem import subindo** (ligado em `games/survivor/main.js`):
- Avisos (`engine/core/events.js`): o mundo emite `door-open`, `door-close`, `thunder`, `splash`, `vehicle-spot`; o jogo decide o som/carro.
- Funções passadas ao motor: `CreateChunks({ scene, colliders, size, generate, onLoad, onUnload, afterUnload })`, `SetDeepTest` (água funda),
  `SetIndoorRoute` (zumbi pela porta/escada), `SetIndoorTest` (parede abafa som). Lobby recebe `choices`, `sound`, `subtitle`. Teclado, as teclas extras.
  As regras recebem `hooks` do `main.js`: `night`, `loaded`, `shake`, `rain` (chuva agora, 0..1), `clock`/`setClock` (hora do dia do clima, 0..1; `climate.time` aceita escrita).
- `shared` pode importar `shared` (ex.: `creatures/zombie-model` usa `SoleDepth` de `characters/player`; `fx/gore` usa `worldgen`).

**Estado e memória (F2)** — o que é instância e o que continua único:
- Instâncias criadas no `main.js`: `chunks = CreateChunks(…)` (com `reset()`), postes carregados dentro de `CreateStreetLights` (`add/remove/reset`),
  vagas de carro dentro de `CreateVehicles` (`register`; vaga nunca usada a mais de 120 m é esquecida; as 3 da largada nunca).
  A horda recebe `loaded(x, z)` pelo `ctx` (antes importava `ChunkLoaded`).
- Continuam únicos por módulo, com reset: grade de colisão (`ResetColliders`), registro de casas (`ResetBuildings`), atlas de placas (`ResetSignAtlas`),
  canal de avisos e ganchos `Set…`. Motivo: virar instância exigiria passar um parâmetro novo por ~7 módulos (movimento, carros, horda, habilidades,
  gore, som, regras) sem ganho hoje — só um jogo roda por vez. Fazer só se um dia precisar de dois mundos ao mesmo tempo.
- Recomeçar em outro lugar do mapa (ex.: Paróquia em outra vila), nesta ordem: `game.clear()` → `chunks.reset()` → `ResetColliders()`,
  `ResetBuildings()`, `ResetSignAtlas()`, `streetLights.reset()`. Hoje ninguém chama: o mundo continua entre partidas.
- Caches do mundo: 15 caches de funções puras usam `LimitedCache(limite)` (`engine/core/memo.js`), limite ≈ 10× o que a área carregada usa.
  `TrimCaches()` roda quando chunks são descarregados e esquece os mais antigos. Caches ligados esquecem juntos (`onEvict`; ex.: vila → lotes em `town.js`).
  Caches por tipo/variante (geometria de casas, móveis, materiais, cores) têm tamanho fixo e continuam `Map` comum.
  Cache novo do mundo, guardado por posição? Use `LimitedCache` e não guarde estado nele (o `npm run check` testa).

**Números do jogo (F3):** todo número de jogabilidade fica em `src/games/survivor/config/balance.js` (o dono ajusta o jogo só ali).
Peças de `shared` recebem os números como parâmetro, com padrão igual ao de antes: `UpdatePlayerMovement(p, dt, colliders, tune)`
(`DEFAULT_MOVE`), `CreateClimate(scene, light, { daySeconds })`. Número novo de jogabilidade? Vai para o `balance.js` com comentário.
Fora do balance de propósito: câmera/split screen, carros (`shared/vehicles/models.js`), animação, mundo e detalhes finos da IA
(tempo caído, tropeço, quantos o empurrão afasta) — candidatos se o dono pedir.

## Contrato de input (proteger)
Teclado e celular usam exatamente o mesmo formato. Não mude sem pedir.
- `game.setInput(id, { mx, mz, ax, az, run, fire })` — mover (-1..1), mirar (-1..1; mirar inclinado = ataca), correr 0/1, `fire` só no mouse.
- `game.act(id, ação)` — `b1` `b2` `b3` (botões da classe) · `shove` · `use` (carro) · `jump` · `reload` · `swap` · `carbine` `shotgun` `pistol` · `up1` `up2` `up3` (carta) ·
  `light` (liga/desliga a lanterna: L no teclado, ▼ no controle, 🔦 no celular; vale caído também).
  Ações do menu da partida (o `main.js` trata, não chegam às regras): `menu` (☰ abre/fecha) · `resume` · `quit` (pede a votação) · `yes` `no` (vota).
  Com o menu aberto, nenhuma outra ação chega ao jogo. Teclado: Esc abre/fecha, Y/N votam. Controle: Start abre/fecha; no menu B fecha e Y pede
  para voltar; na votação A sim, B não.
  Teclado: com cartas na tela, 1/2/3 escolhem a carta (tradução no `main.js`); sem cartas, trocam a arma.
- Celular → relay: `{t:'join', code, name}`, `{t:'in', mx, mz, ax, az, run}` a cada 33 ms, `{t:'act', a}`.
  Com a conexão direta aberta, `in` e `act` (e tudo da tela → celular) vão pelo WebRTC com o mesmo formato; o servidor só passa
  `rtc` (oferta/resposta) e `ice` (endereços). `ConnectHost` entrega ao jogo igual de onde vier (+ `onLink(id, direto)`).
- Entrou no meio da partida (celular ou controle): nasce ao lado de alguém do grupo (`beside` em `survival.js`, o mesmo lugar do amanhecer);
  `game.sync(id)` manda o `state` na hora e, com o menu aberto, o `main.js` manda o `menu` (com a pausa o jogo não roda e o estado não sairia).
- Tela → celular: `{t:'state', hp, max, cls, w, btn, car, dead, st, time, score, held, rv, u, inv, lt, up}` a cada 0,15 s (`lt` = lanterna acesa, 0/1); `hit`, `lobby`, `kick`, `closed`;
  `{t:'menu', open, vote}` = menu da partida aberto (pausa); `vote` = 0 ou `{ by, yes, need, total, left, mine }` (mine: 'yes'/'no'/'').
  `{t:'buzz', ms}` = vibrar ms (tiro, explosão…: `buzz()`/`impact()` em `survival.js`, números em `balance.js · juice.buzz`).
  `up` = cartas para escolher (`[[título, texto], …]`, ou 0); tocar numa manda `{t:'act', a:'up1'|'up2'|'up3'}`. `cls` traz o nível ("🔫 Atirador · Nv 2").
  `u` = texto do botão Usar (🤝 Levantar/🩹 Levantar já/💪 Levantar sozinho · 🪵 Barricar/🔨 Consertar/🪵 Reforçar · 🔍 Revistar/🪚 Desmontar ·
  ⛽ Abastecer/⛽ Bomba · "🪵 Barricar: só por dentro" = aviso, do lado de fora de uma entrada, sem carro perto); `w` ganha " · ⛽ 1,2/3" dentro do carro;
  `inv` = estoque do grupo; `rv` = segundos que o caído ainda espera ajuda (-1 = fora até o amanhecer).
  `use`: aliado caído → barricada (se há tábuas) → móvel → rádio (pôr/pegar) → aviso "precisa de tábuas" → bomba do posto / abastecer
  (se há ⛽ e o tanque não está cheio) → carro. Caído: só `use` (solo).
- No menu: celular manda `{t:'act', a:'prev'|'next'}` para trocar a classe (o `main.js` manda para `lobby.pick` só na fase de menu);
  a tela manda `{t:'lobby', slot, color, total, pick}` (pick = texto da classe escolhida; color = cor da vaga, a mesma do anel no chão). `game.addPlayer(id, nome, vaga, classe)`.
- Jogador do teclado tem id `'local'`. Bots de teste têm id `bot1`…`bot3` e usam o mesmo contrato (`games/survivor/bots.js`).
- Controle de videogame (J14): id `pad0`…`pad3`; `engine/input/gamepad.js` lê a cada quadro e entrega `input` (stick esquerdo = mx/mz,
  direito = ax/az, LT ou L3 = run) e `button` (nomes do padrão). O `main.js` traduz: A jump · B shove · X use · LB b1 · RB b2 · Y b3 ·
  direcional ◀ ▲ ▶ = up1/up2/up3 (cartas, mostradas na TV) · ▼ = light (lanterna). No menu: qualquer botão entra (`lobby.addPad`), ◀ ▶ trocam a classe, Start começa.
  Mensagens das regras para "celulares" com id `pad…` não vão ao relay: `hit` e `buzz` viram tremida (`rumble`), o resto é ignorado.

## Decisões tomadas (não reabra sem perguntar ao dono)
- Multiplayer local e online. Online, por enquanto = modelo Jackbox: amigos remotos assistem pela transmissão (Discord ou Steam Remote Play Together)
  e jogam pelo celular ou controle. **Não** implementar netcode com uma tela por jogador agora.
- Vista isométrica/de cima, câmera atual. JavaScript + Three.js. Sem TypeScript, sem engine própria, sem ECS, sem React.
- Base compartilhada + 3 jogos independentes: este survivor, um souls-like e um RPG. Compartilhar infraestrutura, modelos e mecânicas prontas;
  regras de cada jogo ficam separadas.
- Jogo pago na Steam, com demo. Sem microtransações.
- 70% do esforço em deixar este jogo divertido, 30% em organização. A arquitetura nunca pode virar um projeto maior que o jogo.

## Direção do jogo (decidida em 30/10/2026; detalhes em `docs/GAME-DESIGN.md`)
- Conceito: **B — A paróquia sitiada.** O grupo escolhe uma casa como base, saqueia de dia e defende barricadas à noite.
  Vence quem aguenta 3 noites (Cerco 1/demo: 2 noites). Chefe: a Santa Compaña, à meia-noite da última noite.
- Queda: um aliado levanta em 3 s ao lado, ou um remédio levanta na hora. Sem ajuda em 40 s, só volta no próximo amanhecer.
- Solo: sem companheiros controlados pelo computador; ajustes próprios (remédio inicial, levanta sozinho 1x por noite, +saque).
  `?bots=` é só ferramenta de teste.
- Ordem dos PRs: F1 → F2 → F3 (fundação) e depois J1…J14 (seção 10 do GAME-DESIGN).

## Regras de trabalho
- PRs pequenos. Nunca misture reorganização com mudança de jogabilidade no mesmo PR.
- Preserve sempre: FPS, sistema de chunks, split screen, controle pelo celular, determinismo do mundo, estilo visual e o contrato de input.
- Nenhuma dependência nova sem perguntar (exceção já aprovada: `playwright` como devDependency para o smoke).
- Comentários no código em português, curtos.
- Leve para `engine/` ou `shared/` só o que este jogo já usa E que os outros dois claramente vão precisar. Nada de abstração "para o futuro".

## Formato de cada PR
Título claro + descrição com:
- O que mudou (para leigo, até 5 linhas)
- Por que
- Como testar (passos numerados no Codespaces, dizendo o que ele deve ver)
- Capturas do `npm run smoke` (links para `smoke/*.jpg` no commit do PR)
- Risco e como desfazer

## Proibido nesta fase (até o dono liberar)
Só mudar regras de jogo nos PRs J1…J14 aprovados pelo dono (um por vez). Não criar classes, armas, inimigos, itens ou missões fora desse plano.
Não implementar online com uma tela por jogador. Não mexer na câmera (exceção liberada no J2: tremor de tela, `split.shake`). Não migrar para TypeScript. Não criar sistema Entity/Component. Não publicar nada.

## Fatos que não são óbvios no código
- **Não existe seed.** O mundo é uma função fixa das coordenadas (`hash` em `src/world/noise.js`): toda partida acontece no mesmo mapa.
  Zumbis, clima e efeitos usam `Math.random` (não são determinísticos). "Mesmo mundo" = mesmas casas/estradas/nomes nas mesmas coordenadas.
- **Memória (medida na F2, 10 min de sedã em linha reta, ~14 km, sem desenhar):** antes, +7,5 MB por minuto sem parar (171 → 256 MB);
  os maiores caches eram postes (25 mil itens), chão, descritor de chunk e vilas. Depois da F2: estável em ~197 MB (histórico abaixo).
  Roteiro de medição: não versionado (Playwright + `performance.memory` com `--enable-precise-memory-info --js-flags=--expose-gc`).
- **Atlas de placas** (`shared/worldgen/sign-atlas.js`, 2048×2048, o dono pediu para não aumentar): células fixas por tamanho
  (pequenas 15 + 1 em branco, km 24, nomes 16, painéis 16). `SignUV(chave)` segura o texto; o chunk devolve com `ReleaseSignUV` ao sair
  (via `userData.dispose`, em `signage.js`). Célula só recebe outro texto quando ninguém mais usa o antigo. Sem lugar → `uv.blank`
  (placa sem texto, não segura nada). Medido: 1 grupo usa no máximo 6/8/13/12; tela em 4 numa cidade passa de 16 nomes/painéis
  → algumas placas em branco (antes: texto errado). `SignAtlasStats()` para testes.
- Defeito visual conhecido (não corrigido): nos painéis de direção, nome longo encosta no número de km ("Covavelle5 km").
- `npm audit` acusa falhas em dependências do Vite (nanoid, postcss, source-map-js). Já existiam; não corrigidas (perguntar ao dono antes).
- Depois do merge do PR "limpeza", `git pull` apaga a pasta `node_modules` (ela saiu do Git) → rodar `npm install` de novo.
- **Escala das placas:** 1 km de placa = 32 m de jogo (marcos de km a cada 32 m; cada trecho de 64 m entre cruzamentos = "2 km").
  Os marcos usam |k|, então o km é igual para os dois sentidos da estrada. Cruzamentos: 13% cidade, 29% vila, 58% vazio (`layout.js`).
- Postos de gasolina só existem na N-550 (estrada x = 0; `StationOf` em `layout.js`). A largada é ao lado do posto do km 0.
- Velocidades: andar 4,4 m/s, correr 7,6, mirando 3,1 (`player-movement.js`); sedã 23 m/s, picape 20, jipe 19 (`vehicles/models.js`).
- Raio do barulho que atrai zumbis: tiro 30 m (pistola 22), granada 38, música do Bardo 18, onda 12, dardo 9, katana 7,
  carro andando 18, correr 8, andar 3. A noite muda visão (16 → 9 m) e quantidade (×1,3). Chuva e neblina não afetam os zumbis.
- **Noite (PR iluminacao-noturna):** `engine/render/vision.js` troca o `onBeforeCompile` do protótipo de `MeshLambertMaterial` (uma vez) e põe
  um trecho depois das luzes: longe de quem olha e de toda luz, a luz recebida é multiplicada por `night.floor`. As luzes ficam num
  **mapa de luz** (imagem 256×256 de 150 m, vista de cima, pintada em canvas 2D por `PaintVision` logo antes de cada tela ser desenhada):
  R = círculo de cada jogador · G = cone da lanterna ou dos faróis (some acima de ~3 m: não sobe no telhado) · B = postes (redondo) e casas
  acesas (retângulo da casa; também clareia o cômodo com um tom quente; some acima de ~3,4 m). O shader consulta a imagem **uma vez** por
  ponto. Posição no mundo = `cameraPosition + transpose(mat3(viewMatrix)) * (-vViewPosition)` (sem varying novo). De dia (`dark` = 0) o
  trecho é pulado e nada é pintado. **Não voltar a somar luzes no shader nem a usar PointLight nas casas:** a 1ª versão somava até 14 luzes
  por ponto e tinha 3 PointLight fixas; no navegador sem placa de vídeo o quadro passava de 1.057 → 1.753 ms de dia e 963 → 1.972 ms à
  noite. Com o mapa: ~+15% de dia e ~+13% à noite (a medição oscila ~8%).
  Material Lambert com `onBeforeCompile` próprio tem de chamar `VisionShader(sh)` (vento em `style.js`, `water-props.js`). Material sem luz
  (`MeshBasicMaterial`: poças, placas, rabiscos de vento) usa `VisionUnlit(sh, quanto sobra à noite)`; a água chama `vis_factor` no shader
  dela (`VisionDecl`). Medido: o chão iluminado fica com ~0,16 do brilho do dia, por isso os sem luz usam 0,15–0,25 (com 0,55 o lago
  ficava claro no escuro). Brilho próprio (emissive) e efeitos (tiros, anéis, marcadores de saque) não escurecem, de propósito.
  `games/survivor/night.js`: `update` (quão escuro, de onde cada jogador enxerga) e `paint(jogadores da tela)` (chamado no `split.render`);
  no menu inicial `dark` = 0. Só aparência: os zumbis não ligam para a lanterna.
  **Casas acesas** (`shared/worldgen/house-lights.js`): `hash` da posição da casa < 0,2; por andar e por janela também é sorteio fixo.
  `buildings.js` registra todas as janelas no protótipo (`pr.panes`). Por chunk com casa acesa: 2 draw calls (vidros + luz no chão, aditivos,
  instanciados). Casa com alguém dentro (telhado aberto): os vidros acesos somem (`uHide`). `LampTarget` (postes) decide a hora de acender.
  `houseLights.around` / `streetLights.around(x, z, r, out)` dão as luzes perto de uma tela para o mapa.
- **Sangue e chuva (PR sangue-chuva):** cada mancha (`gore.js`, anel de instâncias) guarda se está ao ar livre (fora de casa; face de
  fora das paredes) e quanto resta dela. `gore.update(dt, chuva)` encolhe as de fora até sumirem: `juice.bloodWash` s na tempestade
  (chuva 1), ~55 s na chuva comum (0,55). Olha 200 manchas por quadro (barato). A chuva chega pelas regras: `hooks.rain()` (`climate.rain`).
  Sem chuva nada some (só quando o anel de 2.500 dá a volta). Só visual: replay igual.
- **Pulo em móveis (PR pulo-nos-moveis):** pulando, obstáculo baixo (`h`) é ignorado enquanto os pés estão acima dele; descendo com o
  centro dentro da caixa, `resolve` (`collision.js`) leva para o lugar livre mais perto (4 lados da caixa, depois anéis até 2,4 m) sem
  parede no meio (`wallBetween`); sem lugar livre, fica onde está e sai andando. Antes saía pelo lado mais perto mesmo que fosse a
  parede: atravessava e caía fora da casa (20 de 59 pulos no teste; agora 0 de 261). Não dá para ficar em cima de móvel (de propósito:
  o zumbi não alcançaria).
- **Caminho dos zumbis (PR zumbis-presos):** no desvio e no A* (`pathing.js`), porta de casa que não é a da rota conta como parede
  (`DoorAt` em `collision.js`; a da rota fica a até 2,5 m do ponto da rota). Na soleira de uma casa que não é a do alvo, `ChaseTarget`
  manda terminar de sair (ponto na frente da porta) antes de seguir. Preso = andou pouco em 0,6 s **ou** não chegou 0,5 m mais perto
  do destino em 2 s (andar em círculo numa ponta de terra na água não era pego). Travou de novo seguindo o caminho do A*: passo de lado
  e outro A* dali (o A* testa a água só no centro de cada quadrado de 1,2 m; um fio de água funda no trecho prendia o zumbi para sempre,
  e recalcular do mesmo lugar dava o mesmo caminho). Antes: zumbi girando na porta por minutos e zumbis do cerco presos na beira do
  lago perto da largada (-36, 2).
- **Saque (J3):** `buildings.js` registra cada móvel no protótipo da casa (`pr.spots`: centro, frente, andar, tipo, cômodo); o gerador converte
  para o mundo (`b.spots`, id = posição + andar, estável ao recarregar) e `SpotsNear(x, z, andar, r)` (registro de casas) devolve os próximos.
  O que foi revistado/desmontado fica em `loot.js` (Map por id) até `game.clear()`. Desmontar não some com o móvel (ele faz parte da malha da casa).
- **Barricadas (J4):** colisor com `only: 'zombie'` (motor: `resolve` ignora para outros tipos) e `door: true` (A* trata como porta)
  e `h: 1` (tiro e visão passam). `DoorsNear`/`HasBuilding` no registro de casas; `door.lock` = zumbi não abre a porta. Estado por porta
  (id = posição) em `barricades.js`; o desenho e o colisor saem/voltam com a casa. Zumbi em perseguição encostado bate (`ctx.bash`).
- **Barricar janela e aviso do Usar (PR barricar-janela):** vale de frente para a janela, por dentro, a até `window.reach` (2,4 m) da parede
  e até meia largura + 0,7 m para o lado (antes: a 1,4 m de um ponto 0,8 m para dentro; com móvel na frente não dava). Entre várias entradas
  ao alcance, vale a mais perto em que ainda há o que fazer. `game.useLabel(p)` = o que o Usar faz agora (com carro e o aviso por fora,
  `bars.hint`): o `hud.js` mostra ao lado do cartão de quem joga sem celular ("E" no teclado, "X" no controle).
- **Janelas (J5a):** `buildings.js` registra as janelas do térreo no protótipo (`pr.windows`: centro na parede, normal para fora, largura);
  o gerador põe no mundo (`b.windows`, id = posição) e `WindowsNear`/`BuildingAt` respondem. A parede continua inteira: o zumbi não passa
  pela colisão, ele pula: `barricades.js` marca `e.climb` (de onde está → encostado no parapeito → ponto de queda) e a horda (`step` em
  `zombies.js`) leva o corpo pelo vão em `window.climb` s, sem colisão; o modelo recebe `e.vault` (0..1: sobe, deita para a frente e mergulha).
  Golpe forte no meio (tropeça/cai/morre) = termina do lado em que estava. Antes ele sumia de fora e aparecia dentro. A horda pergunta `ctx.entry(e, x, z, dt)` antes de andar
  (perseguindo/investigando): alvo numa casa e janela utilizável mais perto que a porta → vai pela janela. Janela com móvel/escada na frente
  não é usada. Vidro quebrado continua quebrado (buraco escuro desenhado por fora). **Ponto de queda** (`landing` em `barricades.js`):
  1,05 m para dentro da face de fora da janela, livre num raio de 0,48 (o zumbi tem 0,42) **e em chão do térreo onde dá para ficar**
  (`FloorAt(...).blocked` = debaixo da escada: o passo é desfeito e o zumbi nunca sai). Antes era 0,8 m checado com 0,35 e todo zumbi que
  pulava ficava entalado (parede ou escada) para sempre: a horda travava empilhada na base. O Labrego não usa janela (só porta, 1,70 m).
  Rede de segurança na horda: parado e entalado (parede/móvel/debaixo da escada) por 1,5 s → lugar livre mais perto (`unwedge`);
  dois zumbis exatamente no mesmo ponto se afastam (a separação antes ignorava distância zero).
- **Cerco (J5b):** a partida começa ao meio-dia (`siege.start`; as regras chamam `hooks.setClock` no 1º quadro). `siege.js` conta as noites pelo
  relógio (`day.nightFrom`/`nightTo`) e devolve `'win'` no amanhecer depois de `siege.nights`. À noite, com rádio posto, `director()` dá à horda
  `{ x, z, extra, share, ring }`: zumbis a mais nos picos (`pulses`), parte nascendo no anel 40–50 m da base; esses ficam com `e.siege` e vão
  investigar a base (não somem ao amanhecer nem por estarem longe dos jogadores, enquanto durar a noite). Sem rádio: horda normal.
  Partida de 2 noites ≈ 17 min (`day.seconds` 600). Munição só do saque (`rules.ammoCap`); os suprimentos a cada 75 s saíram.
  Derrota = todos caídos ao mesmo tempo. Resultado em `st.result` (painel `#result` no `hud.js`) por `rules.resultTime` s.
- **Queda (J6):** `p.dead` = no chão (caído ou fora); `p.out` = fora até o amanhecer; `p.downT` = tempo de espera. `fall.js` levanta no lugar;
  no amanhecer (`siege.update()` devolve `'dawn'`) quem está no chão volta ao lado de alguém de pé (`revive` em `survival.js`).
  O levantar é uma tarefa (`tasks.js`, `a: 'lift'`; `down: true` vale caído, `valid()` cancela se o outro já levantou). Derrota = ninguém de pé
  e ninguém pode levantar sozinho (`fall.canRise()`, só no solo). Solo = 1 jogador (`players.size`); bots contam como jogador.
  `game.hurt(p, dano)` fica exposto para testes (replay).
- **Níveis (J7a):** o nível é `p.level` — **`p.lv` é o andar** (0 = térreo), não confundir. XP em `p.xp`, melhorias em `p.mods` (Set), cartas em `p.cards`,
  escolhas pendentes em `p.picks`, fôlego do Pulmão em `p.move`. Cada efeito fica onde a coisa acontece (`has(p, 'id')` de `levels.js`).
  São 28 cartas: 8 gerais, 16 de classe (`cls`) e 4 combinações (`cls` + `with`: só sorteia se a outra classe estiver no grupo).
  Efeitos das de classe em `abilities/classes.js` (`haste` = Muiñeira; `e.waveAt` = Fogo na roda; `p.dash2` = Investida dupla)
  e em `enemies/zombies.js` (`e.freezeT` = Gelo profundo, parado e sem atacar; corrida mais quieta = Passo de gato).
  Prova feita (J7a e J7b): com os níveis desligados (`need` enorme), o replay deu igual ao do PR anterior.
- **Gasolina (J8):** `v.fuel` (latas) vive no veículo; `fuel.js` gasta pela distância andada com motorista (`perCan` m por lata) e liga
  `v.stall` sem gasolina. `shared` só conhece `v.stall`: `vehicles.js` corta acelerar/ré (freio e volante continuam) e `soundscape.js` desliga
  o motor. Gasolina inicial: carros a até 30 m da largada `start`; os outros, fixa por lugar (`hash` da chave da vaga): 25% com 1 lata, senão
  um restinho. Bombas: centro do posto (`StationOf`) + (-2,4 / -0,2; 1,6), uma vez por posto; alarme = barulho a cada 1,5 s por 10 s.
  Saque mais rico longe da largada (`loot.far`, distância de (0, 0)). Prova feita: com a gasolina desligada, o replay deu igual ao do J7b.
- **Berrador (J9):** um zumbi reaproveitado (`reset`) pode nascer Berrador (`e.kind = 'screamer'`): de dia só em vila/cidade (`InZone`), à noite
  a partir da `screamer.nightFrom`-ª noite (`ctx.nightNo`), no máximo `screamer.max`. Visual: `rig.look(material lilás)` + mais alto e magro; o
  modelo (`shared`) só conhece `look()` e `e.puff`. Viu alguém → estado `inhale` (1,5 s, peito enchendo, anel vermelho, aviso); perdeu de vista
  → desiste por `retry` s; terminou → grito: todo zumbi a 45 m persegue quem ele viu, correndo (`e.rushT`, ×1,5). No cerco à noite com base,
  `siege.boost()` faz um pico extra. Matar dá XP de especial (10). Prova feita: com `chance` 0, o replay deu igual ao do J8.
- **Labrego e Escoitador (J10):** especiais na mesma tabela `SPECIAL` de `zombies.js` (número, cor, proporção); `special()` sorteia na ordem
  Berrador → Labrego → Escoitador e só gasta sorteio quando o tipo pode nascer ali (por isso o replay, que só chega à 1ª noite, ficou igual).
  Labrego: `react()` vira atordoar (stagger `brute.stun`) e nunca cai; empurrão quase não mexe; o bote vira pancada (`ctx.knock` → `p.knocked`
  s sem controle: as regras trocam a entrada por `STILL` e o modelo do jogador deita); barricada e vidro `brute.bash`×. Escoitador: `sees()`
  só por perto (`FEEL`); `noise()` → `hear()`: barulho > `quiet` até `max(r, hear)` m → estado `pounce` (bote até o som).
- **Santa Compaña (J11):** `siege.update()` devolve `'boss'` quando o relógio passa da meia-noite (0,5 → 0) na última noite (uma vez por
  partida, `st.boss`). `compana.js` cria Guia + almas (fantasmas: andam num círculo em volta da casa-base, raio = meia diagonal + `boss.ring`;
  sem base, 12 m em volta do grupo). Não estão na lista da horda: as habilidades miram em `foes()` = zumbis + `ctx.others()` (a lista da
  Compaña), e `hit()` desvia `e.boss` para `compana.damage`. Campos de "zumbi" que as habilidades leem: x, z, lv, radius, dying, hp, maxHp,
  slowT, group, `ice: {}` (não desenha gelo). Vela acesa: `compana.haste()` → `HASTE` em `zombies.js` multiplica a velocidade de todos.
  Tocar a fila: `p.chill` (comando ×`boss.slow`, sem correr) e `p.marked` (`sees()` vê a até `markSight` m, sem cone nem parede).
  Amanhecer: some (`'escapou'`). Resultado em `st.result.boss`. Replay igual (não chega à meia-noite da 2ª noite).
- **Save e progressão (J12a):** `save.js` lê/escreve `localStorage['paroquia-save-v1']` (sem localStorage: só memória, ex.: Node). O progresso
  é do PC, não dos celulares. `?zerar` no endereço apaga. Nível da paróquia: no fim da partida (`finish`, ganhando ou perdendo; Esc no meio
  não conta) entra a **média** do XP ganho pelos jogadores (`p.earned`); `account.need` define a curva. Cartas com `unlock: n` só sorteiam
  com a paróquia no nível n (começa com 16 das 28: as 8 gerais + 2 por classe). ⭐ achado raro (saque) → `onRare`: um achado ainda não
  coletado (`config/finds.js`), salvo na hora, história na tela (`st.find`) e `loot.rareCard` cartas para quem achou (`levels.grant`).
  Replay: o nível 1 restringe o sorteio, então mudou de propósito. Prova: com nível 99 e o achado raro do jeito antigo, deu igual ao J11.
- **Cercos (J12b):** `balance.cercos` (5): paróquia = vila do cruzamento `j` da N-550 (nome por `NodeName(0, j)`), noites, `bruteFrom`,
  `loot` (× chance) e `horde` (× população). `game.setCerco(n)` antes de `addPlayer` (o `main.js` chama no começo e carrega os chunks da
  paróquia na hora). Largada da paróquia = `(0, NodeZ(j) − 32)` — no Cerco 1 dá (0, 0), a largada de sempre; os 3 carros da largada são
  registrados de novo ali. "Longe" do saque e a gasolina inicial contam dessa largada. Vencer guarda o cerco em `save.cercos` e libera o
  próximo (`save.open`). Sem `setCerco` = Cerco 1 com tudo igual (por isso o replay ficou igual).
- **Conexão direta (PR conexao-direta):** depois do `joined`, o celular cria a oferta WebRTC (`CreateLink`, `caller: true`) e manda pelo
  servidor; a tela responde (`host.js`). Canais combinados dos dois lados (`negotiated`): id 0 `in` (sem reenviar, fora de ordem, com
  número `n` crescente: o atrasado é descartado; com a rede engasgada pula o envio) e id 1 `rel` (confiável). Não abriu em 12 s ou caiu
  → manda pelo servidor (o WebSocket fica aberto a partida toda: plano B, `kick`/`closed`, `leave`). STUN grátis (Cloudflare, Google);
  `VITE_ICE='[]'` = só rede local (o smoke usa, para não depender da internet). `?direto=0` no controle = sem conexão direta.
  Servidor: celular só pode mandar `in`, `act`, `rtc`, `ice` (antes um `join` repetido ocupava outra vaga); mensagem > 64 KB derruba.
  Próximos passos combinados com o dono: servidor da sala num plano grátis na internet (2º PR; onde hospedar o site: decidir) ·
  celular volta sozinho à vaga · Electron pela rede de casa. Amigos longe na Steam: Remote Play Together + controle (J14).
- **Celular em pé e nomes (PR celular-e-tela):** o aviso "↻ Vire o celular de lado" (`#turn`) nunca aparecia: o `display: none` padrão vinha
  depois da regra do celular em pé e ganhava dela (ordem no CSS). Em pé: o alto fica só com classe, vida e ☰; `#btns` vira uma fileira própria.
  Celular sem nome manda "Jogador": a vaga vira "Jogador N" (`lobby.addPhone`) e quem entra no meio usa o nome da vaga. Tela dividida:
  `CreateSplitScreen(…, { labelTop(x) })` — o jogo diz quantos px do alto estão ocupados naquela coluna (pílulas, caixa de mensagem).
- **Controle do celular (PR controle-novo):** modos em `#pad[data-mode]`: `wait` (menu), `play`, `msg` (removido/encerrado/desconectado).
  O fundo de triângulos é um SVG gerado em texto no `phone.js`. **Não usar canvas na abertura do controle:** canvas + JPEG levava 1 s sozinho
  e 14–19 s com a TV aberta no smoke (a placa de vídeo ocupada); o 2º celular do smoke passava do tempo. Com SVG: 0,1 s, igual ao antigo.
  Vibração: `vibe()` no `phone.js` não deixa uma vibração curta cortar uma mais forte. Do celular: agarrão (+ pulsos), dano (`hit`), cair,
  levantar, cartas, toque nos botões. Da TV (`buzz`): cada `impact()` vibra quem está a até `buzz.radius` m (mais fraco longe) e `recoil`
  vibra só quem atirou com pistola/carbina (a espingarda já é um `impact`). iPhone não vibra pelo navegador (a Apple não deixa).
- **Tela da partida e menu (PR tela-da-partida):** tudo na TV mede em `em` sobre `--hu` (main.css): 10px numa tela 960×540, cresce com a TV
  (`min(100vw/96, 100vh/54)`), então a proporção é a mesma em qualquer tela. Mensagens (`st.msg`) viram caixa com título + texto por `Parts()`
  (hud.js): corta no 1º " — ", ": " ou "! " se o título tiver até 44 letras; curta (≤ 34) = só título; longa sem pausa = só texto.
  Nomes de jogador passam por `esc()` antes de ir para a tela. Cinzel e Marcellus desenham o 1 como I: a família 'Num' (só algarismos,
  `unicode-range`) usa Cambria/Times/Liberation/Noto Serif do sistema. Pausa (`pause.isOpen()`): `game.update` e os bots não rodam e o
  relógio/portas/postes/vento/câmera recebem dt 0 (o replay não usa o main.js: ficou igual). A votação conta em tempo real (20 s), maioria
  = metade + 1 dos jogadores da partida, quem pede vota sim, bots votam sim, quem sai deixa de contar. Y/N do teclado são capturados antes
  dos outros atalhos (o N de teste = +1 hora). A biblioteca do QR fixa 300px no estilo: o `pause.js` limpa depois de desenhar.
  O QR da partida saiu do canto da tela (e a tecla H que o escondia); a linha de atalhos virou o desenho do menu; o FPS foi para baixo.
- **Teclas de teste** (N +1 hora, K tempo, T desfoque, `?bots=` e B) só existem no `npm run dev` ou num build com `VITE_TEST_KEYS=1`
  (o smoke compila assim: usa N para chegar à noite). No jogo publicado, o N pularia a noite. M (som) vale sempre.
- `window.__game` existe só no `npm run dev` (testes automáticos e depuração); a versão compilada não tem.
- Interiores (`buildings.js`): térreo (cozinha/sala: fogão, balcão, mesa, sofá, cômoda, baú, estante), andar de cima (quarto: cama,
  guarda-roupa, baú, escrivaninha) e sótão das casas de 3 andares (caixotes, barris, sacos, baú). Lojas: prateleiras, balcão, vitrine.
  Os móveis são fundidos numa malha só por casa: para saque, o gerador terá de devolver a posição de cada móvel.

## Plano da sessão de fundação (30/10/2026)
0. Verificação ✓ · 1. PR "limpeza" ✓ · 2. `docs/GAME-DESIGN.md` ✓ (decisões registradas) · 3. Fundação em 3 PRs: F1 (PR #4) · F2 (PR #5) · F3 (PR aberto).
4. Vertical slice (seção 10 do GAME-DESIGN), um PR por vez: J1 · J2 · J3 · J4 · J5a · J5b · J6 · J7a · J7b ✓ (merge em 01/11/2026) · J8 · J9 · J10 · J11 · J12a + correção das janelas · J12b · J14 (PRs abertos, aguardando merge em ordem). Plano J1–J14 completo. J13 (combinações) já entrou no J7b.
Estrutura-alvo da Etapa 3 (criar só pastas com conteúdo real; imports só descem `games` → `shared` → `engine`, verificado por `npm run check`):
```
src/engine/   {core, render, input, net, audio, world, ui}     genérico, não sabe que existem zumbis
src/shared/   {characters, creatures, worldgen, vehicles, fx, audio}  peças opcionais para os 3 jogos
src/games/survivor/  {config/balance.js, rules, enemies, abilities, main.js}
```
Decidido: a Etapa 3 vai em 3 PRs — F1 mover pastas + `npm run check` (+ cortar as dependências que sobem, `THREE.Timer`) ·
F2 estado global → instâncias com `reset()` + caches limpos por distância (medir antes) · F3 `balance.js` + `?bots=3`.

## Histórico de PRs
- **celular-e-tela** — achados no teste geral: com o celular em pé os botões de habilidade ficavam espremidos, o placar cortava e o ☰ sumia
  (o aviso para virar o celular existia, mas uma regra de estilo o escondia sempre); celulares sem nome viravam todos "Jogador"; na tela
  dividida o nome de cada tela ficava por cima das pílulas do placar. Tudo corrigido. Só interface: replay igual.
- **iluminacao-noturna** — pedido do dono: 1 em cada 5 casas acesa à noite (vidro aceso, luz saindo pela janela com a sombra da cruz no chão,
  cômodo iluminado), noite bem escura estilo Zomboid (círculo de 4,5 m + cone da lanterna de 14 m; faróis no carro) e lanterna que todo
  personagem já tem (L · ▼ no controle · 🔦 no celular). Poças, placas, água e rabiscos de vento escurecem junto (bug das poças acesas).
  Só aparência: zumbis iguais, mundo e replay iguais. Números em `balance.js · night`.
- **barricar-janela** — bug achado pelo dono ("não consigo pôr barricada nas janelas"): no teclado e no controle não havia aviso nenhum de
  quando dava para barricar (só o celular mostrava o botão), janela com móvel na frente não deixava e por fora nada acontecia. Agora o cartão
  de quem joga sem celular mostra o que o Usar faz ("E 🪵 Barricar (2)"), o alcance cobre um móvel no meio e por fora aparece "só por dentro".
  Replay igual.
- **janela-animacao** — bug achado pelo dono: o zumbi que entrava pela janela aparecia dentro da casa sem animação. Agora ele se apoia no
  parapeito, mergulha pelo vão e cai dentro (o mesmo 1,5 s de antes, com o corpo passando); golpe forte no meio do pulo derruba do lado em
  que estava. Replay atualizado de propósito.
- **sangue-chuva** — bug achado pelo dono: o sangue não sumia com a chuva (na verdade nunca sumia). Agora a chuva lava aos poucos as
  manchas ao ar livre (chão e paredes de fora): ~55 s na chuva comum, 30 s na tempestade (`balance.js · juice.bloodWash`). Dentro de casa
  ficam. Só visual: replay igual.
- **pulo-nos-moveis** — bug achado pelo dono: pular em cima de móvel encostado na parede jogava o boneco para fora da casa. Agora ele
  desce no lugar livre mais perto, sem atravessar parede (teste sem tela: 261 pulos em todos os móveis perto da largada, 0 fora da casa;
  antes 20 de 59). Vale também para zumbi empurrado para dentro de um móvel. Replay atualizado de propósito.
- **zumbis-presos** — achado no teste geral: zumbis ficavam girando na soleira de casas que estavam entre eles e o alvo e parados na
  beira do lago perto da largada; o cerco chegava mais fraco. Agora: porta de casa fora da rota conta como parede no desvio, quem está
  na soleira termina de sair, andar em círculo sem avançar conta como preso e, travando no caminho calculado, dá um passo de lado e
  recalcula. Medido na mesma partida de 17 min sem tela: presos em porta de outra casa 7 → 0, na beira do lago 5 (até 34) → 2 (saem
  sozinhos). Replay atualizado de propósito (20 zumbis do cerco na base, antes 12).
- **entrar-no-meio** — achado no teste geral: quem entrava no meio nascia na largada, longe do grupo (no teste, a 150 m, sozinho à noite);
  e o celular que entrava com o menu aberto (onde fica o QR) ficava em "Entrando na sala…" até fechar o menu. Agora nasce ao lado de alguém
  e vê a pausa na hora. Smoke: um 3º celular entra com o menu aberto. Replay igual.
- **teclas-de-teste** — achado no teste geral: N (+1 hora) funcionava no jogo publicado e pulava a noite (vencia o cerco sem lutar);
  K, T e `?bots=` também. Agora só no `npm run dev` (ou build com `VITE_TEST_KEYS=1`, o smoke). O menu só mostra "Teste" no dev. Replay igual.
- **comando-unico** — pedido do dono: `npm start` sobe o servidor da sala e o jogo juntos. Correção: no Codespaces o QR não conectava
  (cada porta tem um endereço próprio e a 8080 nem estava aberta); agora o `npm run dev` repassa a conexão pela porta do jogo (`/ws`).
  O site compilado e o smoke continuam iguais. Nenhuma mudança no jogo.
- **tela-da-partida** — pedido do dono ("muito texto na tela", letra feia, mensagens que saem da tela ou quebram linha): letras Cinzel +
  Marcellus (OFL, dentro do jogo); placar em pílulas; cartão pequeno por jogador; mensagens, achado raro e resultado em caixas com cantos
  dourados (título + texto, sem cobrir o meio da tela); cartas da TV de papel. Menu da partida (Esc · Start · ☰ no celular): pausa para todos
  (decisão do dono), desenho de teclas/controle/celular, QR para entrar no meio, Continuar e Voltar ao menu inicial por votação (maioria,
  decisão do dono). Celular: botão ☰, tela PAUSADO e SIM/NÃO grandes, títulos na letra nova. Smoke termina pela votação. Replay igual.
- **controle-novo** — pedido do dono ("controle muito feio" + vibração): o controle do celular ganhou o visual da TV (fundo de triângulos,
  título pêssego, botões com degrau, sticks desenhados, cor da vaga, recarga em relógio, avisos grandes de agarrado/caído com anel dos
  segundos, cartas de papel) e vibração (espingarda forte, pistola/carbina leve, explosão/batida/3º golpe/pisão/grito por distância,
  agarrão em pulsos, cair, levantar, cartas). O controle de videogame treme junto. Mensagens novas: `buzz` e `color` no `lobby`.
  Mesmos botões no mesmo lugar e mesmos comandos. Replay igual.
- **conexao-direta** — pedido do dono (sem dinheiro para servidor; site na Netlify e depois Electron na Steam): celular e tela conversam
  direto (WebRTC, sem biblioteca nova); o servidor só apresenta os dois na entrada e fica de plano B se a rede bloquear. A vaga na TV e o
  celular mostram ⚡ direto / 🌐 servidor. O servidor só repassa `in`/`act`/`rtc`/`ice` de um celular. Smoke: celular direto + 2º celular
  `?direto=0` pelo servidor (troca a classe, é tirado no ✕). Mesmo jogo (replay igual).
- **limpeza** — `node_modules/` fora do Git; `.gitignore` aceita .glb/.gltf; `player-moviment.js` → `player-movement.js`; README sem `reflections.js`;
  `npm run smoke`; este CLAUDE.md; `docs/COMO-FUNCIONA.md`; `docs/TESTE-MANUAL.md`. Nenhuma mudança no jogo.
- **menu-automatico** — pedido do dono: o menu não pergunta mais o aparelho. Cada um entra sozinho na 1ª vaga livre: celular pelo QR,
  teclado/mouse com tecla de jogo (W A S D, setas, espaço) ou clique numa área vazia (mexer o mouse ou clicar em botões não conta — decisão
  do dono, para não criar jogador de teclado "fantasma"), controle com qualquer botão (antes só A/Start). A vaga mostra 📱 ⌨️ 🎮; ✕ tira.
- **j14-controle (J14)** — controle de Xbox/PlayStation no PC (Gamepad API) vira jogador com o mesmo contrato do celular: A ou Start entra
  no menu (vaga "🎮 Controle"; desde o menu-automatico, qualquer botão), ◀ ▶ trocam a classe, Start começa; na partida sticks andam/miram, A pula, B empurra, X usa, LB/RB/Y botões da
  classe, LT corre, direcional escolhe as cartas (na TV); vibra ao levar dano. Pode entrar no meio da partida. Smoke ganhou um controle de mentira.
- **j12b-cercos (J12b)** — 5 cercos escolhidos no menu (◀ ▶ / Q E), cada um numa paróquia da N-550: 1 San Xoán de Vilar (a largada,
  2 noites), 2 Santa Mariña de Cerdeira (3 noites), 3 Santiago de Moreira (Labrego desde a 1ª noite), 4 San Martiño de Lamas (menos saque),
  5 San Xoán de Rois (tudo junto + horda ×1,2). Vencer libera o próximo (save); o rádio e o resultado dizem a paróquia; "🏆 Cerco N liberado".
  Santa Compaña na meia-noite da última noite de cada cerco. Replay igual (Cerco 1).
- **correcao-janelas** — achado no teste geral (partida inteira sem tela): todo zumbi que pulava uma janela caía encostado na parede e ficava
  preso para sempre; a partir da 1ª noite a horda inteira travava empilhada dentro da base (sem morrer nem renascer), então dia 2, 2ª noite e os
  especiais não aconteciam. Agora: ponto de queda livre para o corpo inteiro e fora da escada (42 de 346 janelas usáveis, antes 49 — todas prendiam),
  Labrego só pela porta, rede de segurança contra zumbi entalado, zumbis no mesmo ponto se separam. Replay atualizado de propósito.
- **j12a-save-colecao (J12a)** — save no PC (localStorage). Nível da paróquia: o XP da partida (média dos jogadores, mesmo perdendo) soma
  (150/200/250/300/350/400/500…); cada nível libera 2 melhorias (começa com 16 das 28). Coleção de 30 achados (fitas do rádio, cartas, fotos,
  recortes) com 2 linhas de história: o ⭐ achado raro do saque vira um achado novo, mostra a história e dá 1 melhoria na hora (design, item ⭐).
  Menu: "⛪ Paróquia nível N · 🗝 x/28 melhorias · ⭐ y/30 achados" + botão/tecla C "Coleção". Resultado mostra XP da paróquia e cartas novas.
  `?zerar` apaga o progresso. Replay atualizado de propósito.
- **j11-santa-compana (J11)** — o chefe: à meia-noite da última noite, procissão (Guia com a cruz + 6 almas com velas, sino e cântico) contorna
  a base. Vela acesa: Guia sem dano (a cruz brilha; aviso) e zumbis ×1,25. Encostar na fila: lento 2 s e marcado 15 s (zumbis veem a 30 m).
  Apagar as velas (6 de vida cada) → Guia vulnerável (60) → derrubado: +50 XP para todos, +300 pontos. Some no amanhecer. Placar e resultado
  mostram a Compaña. Luta completa já no Cerco 1 (decisão do dono; a versão "passando ao longe" fica para a demo). Replay igual.
- **j10-labrego-escoitador (J10)** — a partir da 2ª noite (2 de cada no máximo; aviso "🪓👂 Labregos e Escoitadores na horda!"):
  Labrego (terroso, grandão, 26–30 de vida, lento) quebra barricada/vidro 4x mais rápido, não cai com empurrão, golpe forte só atordoa (1,4 s),
  a pancada tira 14 e derruba o jogador 1 s. Escoitador (branco, cego) só sente quem encosta; ouve barulho maior que 3 m (andar não) de até 25 m
  e dá um bote a 7 m/s até o som. XP 10 cada. Berrador e Escoitador ganharam brilho leve (emissive) para aparecer no escuro. Números em `balance.js · zombies.brute / listener`. Replay igual (não chega à 2ª noite).
- **j9-berrador (J9)** — primeiro inimigo especial: Berrador (lilás, mais alto). De dia nas vilas/cidades; à noite a partir da 2ª; 1 por vez.
  Ao ver alguém, para e enche o peito por 1,5 s (inflando, anel vermelho, som, aviso "matem antes do grito"); se terminar, grita: zumbis a 45 m
  vêm correndo (×1,5 por 8 s) atrás de quem ele viu; tremor; no cerco, pico extra de 25 s. Sair da vista ou matar antes cancela. Grita de novo só
  depois de 40 s. XP 10, 40 pontos. Números em `balance.js · zombies.screamer`. Replay atualizado de propósito (no replay, um Berrador começa a encher o peito).
- **j8-gasolina (J8)** — carro gasta gasolina andando (tanque 3 latas; 1 lata ≈ 320 m ≈ ir à vila vizinha e voltar); sem gasolina não acelera
  (freia e vira), motor desliga; avisos "pouca gasolina"/"acabou". Usar perto do carro com ⛽ no estoque abastece (2 s; tanque não cheio), senão entra.
  Bomba do posto: Usar (3 s) → +2 ⛽, uma vez por posto, alarme de 10 s que chama a horda (30 m). Carros da largada com 0,5 lata; abandonados:
  25% com 1 lata (decisão do dono: sem "tirar gasolina"). Saque longe da largada: até +60% de chance e mais remédio/munição. Medidor ⛽ no placar e
  no celular. Replay atualizado de propósito.
- **j7b-classes (J7b)** — 16 melhorias de classe (4 cada) e 4 combinações no sorteio das cartas. Atirador: Silenciador, Bolsos fundos, Bala que atravessa,
  Granada de pescador. Samurai: Corte limpo, Investida dupla, Passo de gato, Redemoinho de aço. Mago: Dardo em cadeia, Chuva de pedras, Gelo profundo,
  Queimada. Bardo: Muiñeira, Coro, Onda forte, Isca. Combinações (= o J13 do plano, antecipado com OK do dono): Estilhaçar, Ritmo de guerra, Fogo na roda, Derrubar e cortar. Números em
  `balance.js · upgrades`. Placar mostra a recarga certa em segundos (`info().buttons[].s`). Replay atualizado de propósito (mais cartas no sorteio).
- **j7a-niveis (J7a)** — XP por abate (1; corredor 2), revistar (3), consertar (2) e noite sobrevivida (20, todos); níveis em 20/30/40/55/70/90/110 XP.
  Subir de nível: coluna de luz dourada, som, 3 s invulnerável, 3 cartas sorteadas (celular: toque; teclado: 1/2/3 na TV). As 8 melhorias gerais.
  Placar: "Nv 2" + barra roxa de XP; tela de resultado mostra o nível de cada um. Bots escolhem carta qualquer. Replay atualizado de propósito.
- **j6-queda (J6)** — quem cai fica 40 s no chão (anel pulsando, tempo no placar e no celular); aliado ao lado levanta com Usar (3 s parado,
  o tempo do caído para); Usar de novo durante o levantar gasta 1 🩹 e levanta na hora; sem ajuda → fora até o amanhecer (volta ao lado de alguém).
  Acabou a volta automática em 25 s. Canção do Bardo levanta só quem não está fora. Solo: 1 🩹 no começo, levanta sozinho 1x até cada amanhecer,
  saque +20%, barricadas perdem vida 25% mais devagar. Bots de teste levantam quem cai perto. Replay atualizado de propósito (cena de queda).
- **j5b-cerco (J5b)** — a partida vira o cerco: começa ao meio-dia, rádio avisa ("o exército chega no amanhecer do 3º dia" e 2 h antes de escurecer);
  à noite o diretor manda a horda contra a base em 2 picos (21h e 2h; 12 zumbis a mais, ×1,6 na 2ª noite, 75% nascem a 40–50 m da base).
  Vitória no amanhecer do 3º dia; derrota quando todos caem; tela de resultado. Suprimentos automáticos de munição removidos (munição só do saque).
  Placar: "☀ Dia 1" / "🌙 Noite 1/2 · 🧟 pico!". Replay atualizado de propósito (relógio anda no replay; 11 zumbis do cerco na base).
- **j5a-base-janelas (J5a)** — janelas do térreo viram entradas: zumbi atrás de alguém lá dentro vai pela janela se for mais perto que a porta,
  bate na barricada, quebra o vidro (4 de vida) e pula em 1,5 s; janela aceita barricada como a porta. Rádio: Usar num lugar livre dentro de uma
  casa marca a base (📻 no placar; anel verde pulsando); Usar perto dele pega de volta. Replay atualizado (zumbis agora usam janelas).
- **j4-barricadas (J4)** — por dentro, perto da porta: Barricar (2 🪵, 2,5 s), Consertar (1 🪵, +20), Reforçar (2 🪵, vida 40 → 80);
  martelo 12 m. Só segura zumbi (gente e tiro passam). Zumbi encostado bate (2 de dano a cada ~1,1 s); tábuas caem em estágios; barrinha de vida
  deitada sobre a porta; aviso "barricada sob ataque"; quebra com estrondo e tremor. `tasks.js` separou o "parado fazendo algo" do saque
  (replay igual depois da separação — verificado). Janelas e rádio/base: J5 (decisão do dono).
- **j3-saque (J3)** — móveis viram pontos de busca: Usar revista (1,5 s parado, barulho 5 m, 50% de achar) e depois desmonta (3 s, martelo 12 m,
  1–2 tábuas); mesa/cama/sofá só desmontam. 5 itens no estoque do grupo (munição vai direto para os Atiradores); marcadores amarelo/laranja a 4 m;
  anel de progresso; estoque no placar e no celular; botão Usar do celular mostra a ação. Números em `balance.js · loot`. Itens ainda sem uso (J4+).
- **j2-juice (J2)** — sensação: anel de barulho (habilidades a partir de 7 m), zumbi pisca branco ao levar golpe (`rig.flash`),
  tremor de tela por distância (explosão, batida, atropelamento, espingarda, 3º golpe, pisão), pausa de 40 ms (3º golpe, pisão, atropelamento),
  clarão do tiro no chão à noite. Tudo em `balance.js · juice`. Um aviso só: `impact(x, z, tipo)` (habilidades, horda e carros → regras).
  Replay atualizado de propósito: só a pausa muda o jogo (com `hitStop` 0 o replay dá igual ao anterior — verificado).
- **j1-escolher-classe (J1)** — classe escolhida no menu (◀ ▶; A/D no teclado; ◀ ▶ na espera do celular), classes repetidas permitidas;
  anel da cor da vaga no chão sob cada jogador + faixa da cor no placar. Quem não troca joga igual (replay igual). Smoke troca classes no menu.
- **correcao-placas** — atlas de placas com células fixas e contagem de quem usa cada texto. Antes: 1.813 placas montadas com texto
  errado em 8 km de estrada (2.590 com tela em 4). Depois: 0 (simulação com o atlas real; tela em 4: 109 em branco). Só visual: mundo e replay iguais.
- **fundacao-balanco (F3)** — `config/balance.js` com todos os números (classes, armas, habilidades, zumbis, regras, dia);
  movimento e clima recebem os números por parâmetro; `?bots=1..3` (tecla B espalha/junta, testa split screen sozinho);
  `npm run check` ganhou o replay (`scripts/sim.mjs`): código original e novo dão o mesmo hash. Mesmo mundo, mesmo jogo.
- **fundacao-instancias (F2)** — `CreateChunks` (instância, `reset()`), postes dentro de `CreateStreetLights`, vagas de carro dentro de
  `CreateVehicles`; `ResetColliders`/`ResetBuildings`/`ResetSignAtlas`; 15 caches com `LimitedCache` + `TrimCaches` no descarregamento;
  `npm run check` ganhou o teste de esquecer caches. Memória em 10 min de sedã (~14 km): antes 171 → 256 MB subindo 7,5 MB/min;
  depois estável em ~195–197 MB a partir do 3º minuto. Mesmo mundo, mesmo jogo.
- **fundacao-pastas (F1)** — código em `src/engine`, `src/shared`, `src/games/survivor`; `npm run check` (camadas + impressão digital do mundo);
  ligações que subiam viraram avisos (`events`) ou funções passadas pelo jogo (`Wire()`); `THREE.Clock` → `THREE.Timer`
  (`engine/core/loop.js`); contrato de input em `engine/input/contract.js`. Mesmo mundo (hash igual ao de antes), mesmo jogo.
- **game-design** — `docs/GAME-DESIGN.md`: diagnóstico, 3 conceitos (escolhido: B, A paróquia sitiada), partida de ~27 min,
  saque, 24 melhorias, inimigos, progressão, juice, plano do vertical slice e comercial. Só documento.

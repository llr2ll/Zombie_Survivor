import * as THREE from 'three'
import { CreateChunks } from '../../engine/world/chunks'
import { SetDeepTest } from '../../engine/world/collision'
import { SetIndoorRoute } from '../../engine/world/pathing'
import { SetIndoorTest } from '../../engine/audio/engine'
import { events } from '../../engine/core/events'
import { StartLoop } from '../../engine/core/loop'
import { TrimCaches } from '../../engine/core/memo'
import { PrewarmBuildings, PrewarmStep } from '../../shared/worldgen/buildings'
import { UpdateBuildings, UpdateDoors, AddBuildings, RemoveBuildings, PointInBuilding, ChaseTarget, BuildingAt } from '../../shared/worldgen/buildings-registry'
import { GenerateChunk } from '../../shared/worldgen/generator'
import { CHUNK_SIZE } from '../../shared/worldgen/map'
import { TooDeep } from '../../shared/worldgen/sidewalk'
import { Fps } from '../../engine/render/follow'
import { CreateSplitScreen, PLAYER_COLORS } from '../../engine/render/splitscreen'
import { Light } from '../../engine/render/light'
import { CreateEntityShadows } from '../../engine/render/entity-shadows'
import { CreateClimate } from '../../shared/worldgen/climate'
import { CreateStreetLights } from '../../shared/worldgen/streetlights'
import { CreateHouseLights } from '../../shared/worldgen/house-lights'
import { wind } from '../../engine/render/style'
import { ConnectHost } from '../../engine/net/host'
import { CreateGame } from './rules/survival'
import { CLASS_ORDER, CLASSES } from './abilities/classes'
import { BALANCE } from './config/balance'
import { CreateBots } from './bots'
import { CreateHud } from './ui/hud'
import { CreateCollection } from './ui/collection'
import { CreateCercoPicker } from './ui/cercos'
import { CreatePause } from './ui/pause'
import { CreateNight } from './night'
import { CreateSave } from './save'
import { UPGRADES } from './config/upgrades'
import { FINDS } from './config/finds'
import { CreateLobby } from '../../engine/ui/lobby'
import { BindKeyboard } from '../../engine/input/keyboard'
import { CreateGamepads } from '../../engine/input/gamepad'
import { CreateSoundscape } from '../../shared/audio/soundscape'
import { sfx, gate } from '../../shared/audio/sfx'

const CLASS_LABELS = CLASS_ORDER.map((k) => `${CLASSES[k].icon} ${CLASSES[k].name}`) // cada vaga escolhe uma (◀ ▶ no menu); repetir pode
const KEYS = { r: 'reload', 1: 'carbine', 2: 'shotgun', 3: 'pistol', l: 'light' } // teclas do Atirador + L = lanterna (as outras são padrão do motor)
// teclas e opções de teste (N +1 hora, K tempo, T desfoque, ?bots=): só no npm run dev ou num build com VITE_TEST_KEYS (o smoke)
const TEST = !!(import.meta.env.DEV || import.meta.env.VITE_TEST_KEYS)
// ?bots=1..3 na URL: jogadores controlados pelo computador, só para teste (bots.js)
const BOTS = !TEST ? 0 : Math.min(3, Math.max(0, parseInt(new URLSearchParams(location.search).get('bots'), 10) || 0))
// progresso no PC (J12a): nível da paróquia e coleção. ?zerar no endereço apaga o progresso (para testar do começo)
const save = CreateSave()
if (new URLSearchParams(location.search).has('zerar')) save.reset()

// O motor e o mundo não conhecem este jogo: aqui o jogo liga as peças (água, casas, sons do mundo).
function Wire() {
  SetDeepTest(TooDeep) // água funda bloqueia a passagem
  SetIndoorRoute(ChaseTarget) // zumbis entram pela porta e sobem a escada
  SetIndoorTest(PointInBuilding) // parede no meio abafa o som
  events.on('door-open', (d) => sfx('dooropen', d))
  events.on('door-close', (d) => sfx('doorclose', d))
  events.on('thunder', (d) => sfx('thunder', d))
  events.on('splash', (d) => gate('splash', 0.08) && sfx('splash', d))
}

export async function LoadGame() {
  Wire()
  const gameWindow = document.getElementById('render-target')
  const camera = new THREE.PerspectiveCamera(55, gameWindow.offsetWidth / gameWindow.offsetHeight, 0.4, 150)
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  const scene = new THREE.Scene()
  const colliders = []

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(gameWindow.offsetWidth, gameWindow.offsetHeight)
  gameWindow.appendChild(renderer.domElement)
  const climate = CreateClimate(scene, Light(scene, renderer), { daySeconds: BALANCE.day.seconds }) // dia/noite, chuva, neblina, vento
  const entityShadows = CreateEntityShadows(scene)
  const streetLights = CreateStreetLights(scene) // postes acendem à noite, semáforos trocam de cor
  const houseLights = CreateHouseLights() // algumas casas acesas à noite (vidro, luz da janela no chão, cômodo claro)
  const night = CreateNight({ streetLights, houseLights }) // noite escura: cada jogador vê em volta e no cone da lanterna
  // mapa em pedaços: casas e postes entram e saem junto com cada chunk; os caches do mundo esquecem o que ficou para trás
  // (para recomeçar em outro lugar: game.clear(), chunks.reset(), ResetColliders/ResetBuildings/ResetSignAtlas, streetLights.reset(), houseLights.reset())
  const chunks = CreateChunks({
    scene, colliders, size: CHUNK_SIZE, generate: GenerateChunk,
    onLoad: (c) => { AddBuildings(c.userData.buildings); streetLights.add(c.userData.lamps); houseLights.add(c.userData.houses) },
    onUnload: (c) => { RemoveBuildings(c.userData.buildings); streetLights.remove(c.userData.lamps); houseLights.remove(c.userData.houses) },
    afterUnload: TrimCaches,
  })

  // tela dividida: o nome de cada tela de cima fica abaixo das pílulas do placar e, se a caixa de mensagem estiver na frente, abaixo dela
  const labelTop = (x) => {
    const top = document.getElementById('top')?.getBoundingClientRect().bottom || 0, m = document.querySelector('#msg.on')?.getBoundingClientRect()
    return m && x > m.left - 220 && x < m.right ? Math.max(top, m.bottom) : top
  }
  const split = CreateSplitScreen(renderer, scene, { labelTop })
  const sound = CreateSoundscape() // vento, chuva, água, motores, passos, zumbis… (efeitos soltos: audio/sfx.js)
  let hud, game, net, bots, pause, room
  let phase = 'lobby' // 'lobby' | 'playing'

  // celulares conectados recebem "você é o Jogador N, aguardando o host" enquanto o menu está aberto
  function notifyPhones() {
    if (phase !== 'lobby' || !net) return
    const list = lobby.entries()
    for (const e of list) if (e.type === 'phone') net.send(e.id, { t: 'lobby', slot: e.slot + 1, color: PLAYER_COLORS[e.slot], total: list.length, pick: CLASS_LABELS[e.choice] })
  }
  function toLobby() {
    pause.reset()
    sound.clear()
    game.clear()
    bots.clear()
    split.reset()
    phase = 'lobby'
    lobby.show()
    paroquia()
    notifyPhones()
  }

  const lobby = CreateLobby({
    onStart: (entries) => {
      phase = 'playing'
      pause.reset()
      sfx('start')
      split.reset()
      lobby.hide()
      game.setCerco(cercos.value()) // J12b: paróquia, noites e regras do cerco escolhido
      const o = game.cerco().origin
      chunks.update([o]); chunks.process(999) // a paróquia pode ser longe da largada: carrega antes de começar
      for (const e of entries) game.addPlayer(e.id, e.name, e.slot, e.choice)
      if (BOTS) bots.add([0, 1, 2, 3].filter((s) => !entries.some((e) => e.slot === s))) // bots nas vagas livres
    },
    onKick: (id) => (id.startsWith('pad') ? pads.forget(id) : net.send(id, { t: 'kick', msg: 'Você foi removido da sala' })), // controle: pode entrar de novo com A
    onChange: notifyPhones,
    choices: CLASS_LABELS, sound: sfx, subtitle: 'Sobreviva aos zumbis · até 4 jogadores',
  })

  net = ConnectHost({
    onRoom: (code) => { room = code; if (pause) pause.setRoom(code); lobby.setRoom(code); lobby.setOnline(true) }, // QR da partida fica no menu (Esc)
    onOffline: () => {
      lobby.setOnline(false)
      for (const e of lobby.entries()) if (e.type === 'phone') game.removePlayer(e.id)
      lobby.resetPhones()
    },
    onJoin: (id, name) => {
      const slot = lobby.addPhone(id, name)
      if (slot < 0) return net.send(id, { t: 'kick', msg: 'Sala cheia' })
      if (phase !== 'playing') return
      const e = lobby.entries().find((q) => q.id === id) // o nome é o da vaga (celular sem nome = "Jogador N")
      game.addPlayer(id, e.name, slot, e.choice) // entrada tardia: já nasce na partida, ao lado do grupo
      game.sync(id) // o controle aparece na hora (com o menu aberto o jogo não roda e o estado não sairia)
      if (pause.isOpen()) net.send(id, { t: 'menu', ...pause.info(id) }) // entrou com o menu aberto: vê a pausa
    },
    onLeave: (id) => { lobby.removeId(id); game.removePlayer(id) },
    onLink: (id, on) => lobby.setLink(id, on), // ⚡ direto / 🌐 servidor na vaga do celular
    onInput: (id, m) => game.setInput(id, m),
    // no menu, o celular só troca a classe (◀ ▶); na partida, as ações vão para o jogo (menos as do menu da partida: ☰, votar)
    onAct: (id, a) => (phase === 'lobby' ? lobby.pick(id, a === 'prev' ? -1 : a === 'next' ? 1 : 0) : menuAct(id, a) || game.act(id, a)),
  })
  // controles de videogame (J14): A (ou Start) entra no menu; ◀ ▶ trocam a classe; Start começa. Na partida, o mesmo contrato do
  // celular: sticks no setInput e os botões viram ações (o direcional escolhe as cartas de melhoria)
  const PAD = { a: 'jump', b: 'shove', x: 'use', lb: 'b1', rb: 'b2', y: 'b3', left: 'up1', up: 'up2', right: 'up3', down: 'light' }
  const pads = CreateGamepads({
    join: (id) => { // A ou Start de um controle novo: ocupa uma vaga (na partida, já nasce jogando)
      const slot = lobby.addPad(id, `Controle ${+id.slice(3) + 1}`)
      if (slot < 0) return false
      const e = lobby.entries().find((q) => q.id === id)
      if (phase === 'playing') game.addPlayer(id, e.name, slot, e.choice)
      return true
    },
    button: (id, b) => {
      if (!lobby.has(id)) return pads.forget(id) // tirado da vaga no menu: o próximo A entra de novo
      if (phase === 'lobby') { if (b === 'left' || b === 'right') lobby.pick(id, b === 'left' ? -1 : 1); else if (b === 'start') lobby.start(); return }
      if (b === 'start') return pause.toggle('pad')
      // menu aberto: A/B votam; sem votação, Y pede para voltar ao menu inicial e B fecha
      if (pause.isOpen()) { if (pause.voting()) { if (b === 'a' || b === 'b') pause.cast(id, b === 'a') } else if (b === 'y') pause.ask(id); else if (b === 'b') pause.close(); return }
      if (PAD[b]) game.act(id, PAD[b])
    },
    input: (id, m) => { if (phase === 'playing' && game.players.has(id)) game.setInput(id, m) },
    leave: (id) => { lobby.removeId(id); game.removePlayer(id) }, // controle desligado
  })
  // as regras mandam mensagens para "celulares": as dos controles ficam aqui (levou dano = tremida; buzz = tremida do tamanho do impacto)
  const padMsg = (id, m) => (m.t === 'hit' ? pads.rumble(id) : m.t === 'buzz' && pads.rumble(id, Math.min(1, 0.25 + m.ms / 200), m.ms))
  const gameNet = { send: (id, m) => (id.startsWith('pad') ? padMsg(id, m) : net.send(id, m)) }
  game = CreateGame(scene, colliders, gameNet, { onEnd: toLobby, night: () => climate.time < BALANCE.day.nightTo || climate.time > BALANCE.day.nightFrom, loaded: chunks.loaded, shake: split.shake, clock: () => climate.time, setClock: (t) => { climate.time = t }, rain: () => climate.rain, save })
  events.on('vehicle-spot', (p) => game.vehicles.register(p)) // vaga na estrada → carro dirigível
  if (import.meta.env.DEV) window.__game = game // só no npm run dev: para testes automáticos e depuração
  hud = CreateHud(game, climate)
  // menu da partida (pausa para todos): controles, QR e votação para voltar ao menu inicial
  pause = CreatePause({
    voters: () => [...game.players.values()].map((p) => ({ id: p.id, name: p.name, color: PLAYER_COLORS[p.idx % 4], bot: p.id.startsWith('bot') })),
    onQuit: () => toLobby(),
    onChange: () => { if (phase === 'playing') for (const e of lobby.entries()) if (e.type === 'phone') net.send(e.id, { t: 'menu', ...pause.info(e.id) }) },
  })
  if (room) pause.setRoom(room)
  document.getElementById('menu-btn').addEventListener('click', () => pause.open('kb'))
  // ações do menu vindas do celular: ☰ abre/fecha; com o menu aberto, nada chega ao jogo
  function menuAct(id, a) {
    if (a === 'menu') { pause.toggle('ph'); return true }
    if (!pause.isOpen()) return false
    if (a === 'resume') pause.close()
    else if (a === 'quit') pause.ask(id)
    else if (a === 'yes' || a === 'no') pause.cast(id, a === 'yes')
    return true
  }
  // menu: nível da paróquia, melhorias liberadas e achados (J12a)
  const collection = CreateCollection(save)
  const cercos = CreateCercoPicker(save) // qual cerco jogar (J12b)
  function paroquia() {
    const d = save.data, open = UPGRADES.filter((u) => (u.unlock || 1) <= d.nivel).length
    lobby.setSubtitle(`⛪ Paróquia nível ${d.nivel} · 🗝 ${open}/${UPGRADES.length} melhorias · ⭐ ${d.achados.length}/${FINDS.length} achados`)
    collection.refresh()
    cercos.refresh()
  }
  paroquia()
  bots = CreateBots(game, BOTS)
  // teclado: com cartas de melhoria na tela, 1/2/3 escolhem a carta (senão, trocam a arma do Atirador)
  const PICK = { carbine: 'up1', shotgun: 'up2', pistol: 'up3' }
  // mira do mouse: o ponto do mundo debaixo do cursor (à altura do peito), a partir do boneco. Antes saía do meio da tela:
  // com outro jogador na mesma tela, ou com a tela dividida, o tiro ia torto
  const _ray = new THREE.Vector3(), _aim = [0, 1]
  let views = []
  function aimAt(mx, my) {
    const p = game.players.get('local'), v = p && views.find((q) => q.group.members.includes(p))
    if (!v || phase !== 'playing') return null
    const b = renderer.domElement.getBoundingClientRect(), r = v.rect, o = v.cam.position
    _ray.set(((mx - b.left - r.x) / r.w) * 2 - 1, 1 - ((my - b.top - r.y) / r.h) * 2, 0.5).unproject(v.cam).sub(o)
    if (_ray.y > -1e-4) return null
    const t = ((p.gy || 0) + 1 - o.y) / _ray.y, x = o.x + _ray.x * t - p.x, z = o.z + _ray.z * t - p.z, l = Math.hypot(x, z)
    if (l > 0.15) { _aim[0] = x / l; _aim[1] = z / l } // cursor em cima do boneco: continua mirando para onde estava
    return _aim
  }
  const kb = BindKeyboard({ players: game.players, setInput: game.setInput, act: (id, a) => pause.isOpen() || game.act(id, game.players.get(id)?.cards && PICK[a] ? PICK[a] : a) }, KEYS, aimAt)
  setInterval(notifyPhones, 1000)
  // Esc abre/fecha o menu da partida; na votação, Y e N votam pelo jogador do teclado
  // (captura antes dos outros atalhos: o N da votação não pode virar o "+1 hora" de teste)
  addEventListener('keydown', (e) => {
    if (phase !== 'playing' || e.repeat) return
    const k = e.key.toLowerCase()
    if (k === 'escape') pause.toggle('kb')
    else if (pause.voting() && (k === 'y' || k === 'n')) { e.stopImmediatePropagation(); pause.cast('local', k === 'y') }
  }, true)

  PrewarmBuildings() // enfileira as geometrias das casas; PrewarmStep gera uma por quadro (evita engasgo ao carregar chunks)
  // carrega o entorno inicial de uma vez
  chunks.update([{ x: 0, z: 0 }])
  chunks.process(999)

  addEventListener('resize', () => {
    const w = gameWindow.offsetWidth, h = gameWindow.offsetHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  })

  let orbit = 0
  function draw(dt) {
    // menu da partida aberto = pausa: o mundo para (gdt = 0), mas a tela continua desenhando
    const paused = phase === 'playing' && pause.isOpen(), gdt = paused ? 0 : dt
    if (phase === 'playing' && !paused) bots.update(dt) // só com ?bots=
    pads.update() // controles de videogame (lidos a cada quadro)
    if (phase === 'playing' && !paused) kb.update() // mirando com o mouse: a mira acompanha o cursor
    if (!paused) game.update(dt)
    pause.update(dt) // tempo da votação
    wind.value += gdt // vento: só um uniform; o balanço acontece na GPU
    const list = [...game.players.values()]
    const pts = list.length ? list : [{ x: 0, z: 0 }]
    climate.update(gdt, list.length ? list.filter((p) => !p.dead) : [{ x: 8, z: -6 }])
    entityShadows.update(list, game.enemies, game.vehicles.list)
    streetLights.update(gdt, climate.time, climate.weather.over, pts)
    houseLights.update(gdt, climate.time, climate.weather.over, list.map((p) => BuildingAt(p.x, p.z)).filter(Boolean))
    night.update(dt, list, climate.time, phase === 'playing')
    UpdateDoors(gdt, list, game.enemies) // portas abrem quando alguém chega perto
    sound.update(gdt, game, climate, streetLights, phase === 'lobby')
    PrewarmStep()
    if (phase === 'lobby') {
      chunks.update(pts)
      chunks.process(2)
      // no menu, a câmera gira devagar em volta do posto, de fundo
      orbit += dt * 0.1
      camera.position.set(8 + Math.sin(orbit) * 22, 11, -6 + Math.cos(orbit) * 22)
      camera.lookAt(8, 1.5, -6)
      hud.update(dt)
      UpdateBuildings([])
      climate.view(camera)
      split.full(camera)
    } else {
      // uma tela por grupo de jogadores; com a tela dividida cada jogador carrega menos chunks (mantém o FPS)
      views = split.update(list, gdt)
      chunks.update(pts, views.length > 1 ? 2 : 3)
      chunks.process(1)
      hud.update(dt)
      split.render(views, (v) => { UpdateBuildings(v.group.members); climate.view(v.cam); night.paint(v.group.members) }) // cada tela mostra o andar de quem está nela (telhado some)
    }
    Fps()
  }
  return StartLoop(renderer, draw)
}

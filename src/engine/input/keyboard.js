// Jogador local (mouse + teclado): só existe se uma vaga "Mouse e teclado" foi escolhida no menu.
// WASD move · mouse mira · clique esquerdo ataca · clique direito só mira · Shift corre · Espaço pula · E entra/sai do veículo
// Q / F / G = botões da classe · V empurra (solta do agarrão, pisa em zumbi caído) · E usa
// extra = teclas do jogo, somadas às padrão (ex.: { r: 'reload', 1: 'carbine' })
// aim(x, y) = para onde o cursor aponta a partir do boneco, no mundo: [ax, az] ou null (o jogo sabe onde o boneco está na tela;
// sem isso a mira sai do meio da tela, o que só vale quando o boneco está sozinho bem no centro)
export const DEFAULT_KEYS = { q: 'b1', f: 'b2', g: 'b3', v: 'shove', e: 'use' }
const ARROWS = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' } // as setas andam como W A S D
// tecla do evento: os números valem com Shift apertado (correndo, "1" chegava como "!")
const keyOf = (e) => { const k = e.code && e.code.startsWith('Digit') ? e.code[5] : e.key.toLowerCase(); return ARROWS[k] || k }
export function BindKeyboard(game, extra = {}, aim = null) {
  const ACT = { ...DEFAULT_KEYS, ...extra }
  const keys = {}
  let mx = 0, my = 0, left = false, right = false
  const active = () => game.players.has('local')
  const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')

  function push() {
    if (!active()) return
    const x = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), z = (keys.s ? 1 : 0) - (keys.w ? 1 : 0)
    let ax = 0, az = 0
    if (left || right) {
      const a = aim && aim(mx, my)
      if (a) { ax = a[0]; az = a[1] } else { const dx = mx - innerWidth / 2, dz = my - innerHeight / 2, l = Math.hypot(dx, dz) || 1; ax = dx / l; az = dz / l }
    }
    game.setInput('local', { run: !!keys.shift, mx: x, mz: z, ax, az, fire: left ? 1 : 0 })
  }
  addEventListener('keydown', (e) => {
    if (typing(e)) return
    const k = keyOf(e)
    if (!active()) return
    if (e.code === 'Space') { e.preventDefault(); game.act('local', 'jump') }
    if (k === 'shift') keys.shift = true
    if ('wasd'.includes(k) && k.length === 1) keys[k] = true
    if (ACT[k] && !e.repeat) game.act('local', ACT[k])
    push()
  })
  addEventListener('keyup', (e) => { keys[keyOf(e)] = false; push() })
  addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; push() })
  addEventListener('mousedown', (e) => { if (!active()) return; if (e.button === 2) right = true; else left = true; push() })
  addEventListener('mouseup', (e) => { if (e.button === 2) right = false; else left = false; push() })
  addEventListener('contextmenu', (e) => { if (active()) e.preventDefault() })
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; left = right = false; push() })
  // a cada quadro, mirando: o boneco e a câmera andam, a mira continua no cursor
  return { update() { if (left || right) push() } }
}

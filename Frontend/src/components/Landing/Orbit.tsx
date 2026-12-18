import { useEffect, useRef } from 'react'

// Project a lit hemisphere onto a character grid. A repeatable field keeps
// the stars and the type texture in place between renders.
function paint(ctx: CanvasRenderingContext2D) {
  let seed = 47
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function glow(x: number, y: number, radius: number, opacity: number) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
    light.addColorStop(0, '#fff8ec')
    light.addColorStop(1, 'transparent')
    ctx.globalAlpha = opacity
    ctx.fillStyle = light
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  ctx.clearRect(0, 0, 1600, 900)
  ctx.save()
  ctx.translate(800, 295)
  for (let i = 0; i < 1200; i++) {
    const x = random() * 1600 - 800,
      y = random() * 900 - 295
    const size = random() ** 6 * 1.5 + 0.45
    if (y > 140 && Math.abs(x) < 355) continue
    ctx.fillStyle = '#f7f2ed'
    ctx.globalAlpha = random() * 0.44
    ctx.fillRect(x, y, size, size)
    if (i % 38 === 0) {
      ctx.fillRect(x - 3, y, 7, 1)
      ctx.fillRect(x, y - 3, 1, 7)
      glow(x, y, 13, 0.1)
    }
  }

  function arc(start: number, end: number, opacity: number) {
    ctx.globalAlpha = opacity
    ctx.strokeStyle = '#e3dfd8'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(0, 0, 295, 57, -0.34, start, end)
    ctx.stroke()
  }
  arc(Math.PI, 2 * Math.PI, 0.14)
  const radius = 164
  glow(72, -93, 228, 0.19)
  glow(86, -122, 85, 0.15)
  ctx.globalAlpha = 1
  ctx.fillStyle = '#060606'
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, 2 * Math.PI)
  ctx.fill()
  ctx.clip()
  glow(95, -156, 184, 0.5)
  glow(6, -174, 100, 0.23)

  ctx.font = '10px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const chars = '·.:+x*=o008#%@'
  for (let y = -radius; y <= radius; y += 10) {
    for (let x = -radius; x <= radius; x += 8) {
      const z = Math.sqrt(Math.max(0, radius ** 2 - x ** 2 - y ** 2))
      const light = Math.max(0, (x * 0.58 - y * 0.83 - z * 0.48) / radius)
      const intensity = Math.min(1, light * (0.55 + 0.72 * random()) + 0.07 * random())
      ctx.fillStyle = '#fffdf8'
      ctx.globalAlpha = intensity
      ctx.fillText(chars[Math.floor(intensity * (chars.length - 1))], x, y)
    }
  }
  ctx.restore()
  ctx.save()
  ctx.translate(800, 295)
  arc(0, Math.PI, 0.32)
  // A glint on the front edge of the orbit.
  glow(-219, 114, 24, 0.35)
  glow(-219, 114, 7, 1)
  ctx.fillStyle = 'white'
  ctx.fillRect(-220, 107, 1, 14)
  ctx.fillRect(-226, 114, 14, 1)
  ctx.restore()
}

export function Orbit() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) paint(ctx)
  }, [])
  return <canvas aria-hidden="true" ref={ref} className="orbit-art" width={1600} height={900} />
}

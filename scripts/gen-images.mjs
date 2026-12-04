import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/products')
await mkdir(dir, { recursive: true })

const items = [
  ['puer', '#2f4a38', '#d7b56d', 'cake'],
  ['dianhong', '#6e2e24', '#e6c27a', 'jar'],
  ['rice', '#efe6d4', '#c4a46a', 'sack'],
  ['oil', '#f4e7c4', '#8d6a2f', 'bottle'],
  ['walnut', '#8a5a32', '#f0d2a8', 'nut'],
  ['beef', '#7a2e24', '#e7b089', 'meat'],
  ['tissue', '#f7f1e6', '#d7c4a3', 'tissue'],
  ['laundry', '#e7eef2', '#3d6f86', 'bottle'],
  ['towel', '#f3e6ea', '#c46b73', 'towel'],
  ['cup', '#2c3136', '#d5dde3', 'cup'],
  ['hiker', '#241c16', '#c44536', 'backpack'],
  ['tote', '#f6f1e8', '#1c1712', 'tote'],
  ['messenger', '#24362e', '#d7b56d', 'messenger'],
  ['duffel', '#3a342c', '#e6d3b0', 'duffel'],
  ['sling', '#c44536', '#f8efe6', 'sling'],
  ['placeholder', '#e7dfd2', '#1c1712', 'tote'],
]

function shapes(kind, fg) {
  if (kind === 'cake') {
    return `<ellipse cx="200" cy="230" rx="120" ry="36" fill="${fg}" opacity="0.35"/>
      <ellipse cx="200" cy="200" rx="110" ry="34" fill="${fg}"/>
      <rect x="96" y="150" width="208" height="50" fill="${fg}"/>
      <ellipse cx="200" cy="150" rx="104" ry="32" fill="#f4efe6"/>
      <circle cx="200" cy="148" r="18" fill="none" stroke="${fg}" stroke-width="4"/>`
  }
  if (kind === 'jar') {
    return `<rect x="150" y="90" width="100" height="24" rx="6" fill="${fg}"/>
      <path d="M130 120 h140 v150 a40 40 0 0 1-40 40 h-60 a40 40 0 0 1-40-40z" fill="${fg}"/>
      <rect x="150" y="170" width="100" height="16" fill="#fff" opacity="0.35"/>`
  }
  if (kind === 'sack') {
    return `<path d="M120 150 q80-80 160 0 l20 170 q-10 40-100 40 q-90 0-100-40z" fill="${fg}"/>
      <path d="M160 130 q40-30 80 0" fill="none" stroke="#fff" stroke-width="8" opacity="0.5"/>`
  }
  if (kind === 'bottle') {
    return `<rect x="176" y="70" width="48" height="36" rx="6" fill="${fg}"/>
      <path d="M150 120 h100 l16 200 h-132z" fill="${fg}"/>
      <rect x="168" y="180" width="64" height="18" fill="#fff" opacity="0.35"/>`
  }
  if (kind === 'nut') {
    return `<ellipse cx="170" cy="210" rx="46" ry="58" fill="${fg}" transform="rotate(-20 170 210)"/>
      <ellipse cx="230" cy="190" rx="42" ry="54" fill="${fg}" transform="rotate(18 230 190)"/>
      <ellipse cx="210" cy="250" rx="40" ry="48" fill="${fg}"/>`
  }
  if (kind === 'meat') {
    return `<path d="M90 210 q40-90 120-70 q80 10 90 70 q10 80-70 90 q-90 10-140-90z" fill="${fg}"/>
      <circle cx="230" cy="180" r="16" fill="#5c2a22"/>`
  }
  if (kind === 'tissue') {
    return `<rect x="90" y="140" width="220" height="130" rx="16" fill="${fg}"/>
      <path d="M150 140 q50 50 100 0" fill="#fff"/>
      <path d="M170 150 q30 40 70 0" fill="none" stroke="${fg}" stroke-width="6"/>`
  }
  if (kind === 'towel') {
    return `<rect x="110" y="90" width="180" height="230" rx="18" fill="${fg}"/>
      <rect x="130" y="110" width="140" height="190" fill="none" stroke="#fff" stroke-width="6" opacity="0.6"/>`
  }
  if (kind === 'cup') {
    return `<path d="M140 90 h120 l-16 200 h-88z" fill="${fg}"/>
      <path d="M260 130 h30 a40 40 0 0 1 0 70 h-24" fill="none" stroke="${fg}" stroke-width="14"/>
      <rect x="156" y="150" width="80" height="14" fill="#1c1712" opacity="0.25"/>`
  }
  if (kind === 'backpack') {
    return `<rect x="120" y="110" width="160" height="190" rx="28" fill="${fg}"/>
      <path d="M150 110 v-20 a50 50 0 0 1 100 0 v20" fill="none" stroke="${fg}" stroke-width="14"/>
      <rect x="150" y="180" width="100" height="46" rx="10" fill="#1c1712" opacity="0.25"/>
      <rect x="186" y="150" width="28" height="18" rx="4" fill="#f4e7c8"/>`
  }
  if (kind === 'tote') {
    return `<path d="M120 150 h160 l-16 160 h-128z" fill="${fg}"/>
      <path d="M150 150 v-30 a50 50 0 0 1 100 0 v30" fill="none" stroke="${fg}" stroke-width="12"/>`
  }
  if (kind === 'messenger') {
    return `<path d="M80 170 h240 l-20 130 h-200z" fill="${fg}"/>
      <path d="M90 170 q110-70 230 10" fill="none" stroke="${fg}" stroke-width="12"/>
      <rect x="150" y="210" width="100" height="28" rx="8" fill="#f4e7c8"/>`
  }
  if (kind === 'duffel') {
    return `<rect x="70" y="160" width="260" height="110" rx="40" fill="${fg}"/>
      <path d="M140 160 v-30 h120 v30" fill="none" stroke="${fg}" stroke-width="12"/>
      <rect x="176" y="190" width="48" height="28" rx="6" fill="#1c1712" opacity="0.25"/>`
  }
  return `<rect x="150" y="150" width="150" height="110" rx="24" fill="${fg}"/>
    <path d="M150 190 h-40 a30 30 0 0 0 0 40 h40" fill="${fg}"/>
    <circle cx="250" cy="200" r="8" fill="#f4e7c8"/>`
}

for (const [name, bg, fg, kind] of items) {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <rect width="400" height="400" fill="${bg}"/>
  <circle cx="320" cy="70" r="90" fill="#ffffff" opacity="0.08"/>
  ${shapes(kind, fg)}
</svg>`
  await writeFile(path.join(dir, `${name}.svg`), svg)
}

console.log(`wrote ${items.length} product images`)

export const styles = `
* { box-sizing: border-box }
[hidden] { display: none !important }
body {
  margin: 0;
  height: 100vh;
  height: 100dvh;
  display: grid;
  grid-template-rows: auto minmax(12rem, 1fr) auto;
  background: #f5f0e6;
  color: #30291f;
  font: 500 15px/1.35 system-ui, sans-serif;
  --rust: #923d26;
}
header, nav, footer, .top, .tools, button, a {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: .55rem;
}
header, .top {
  justify-content: space-between;
  padding: clamp(12px, 2.8vh, 30px) 0;
}
header {
  margin: 0 4vw;
  border-bottom: 1px solid #d6cbba;
}
h1, h2 {
  margin: 0;
  font: normal clamp(1.6rem, 3.5vw, 2.65rem)/1.1 Georgia, serif;
  overflow-wrap: anywhere;
}
button, a {
  min-width: 44px;
  min-height: 44px;
  padding: 0 .65rem;
  border: 0;
  border-radius: 6px;
  font: inherit;
  color: inherit;
  background: transparent;
  cursor: pointer;
  text-decoration: none;
}
button:hover:enabled, a:hover { background: #84674b1c }
button:disabled { opacity: .35; cursor: default }
:focus-visible { outline: 3px solid currentColor; outline-offset: 2px }
nav { flex-shrink: 0; font-variant-numeric: tabular-nums }
nav button { color: var(--rust); border: 1px solid #d6cbba; border-radius: 50% }
#counter { min-width: 8em; text-align: center }
main {
  margin: clamp(12px, 3vh, 36px) 3vw 0;
  display: grid;
  place-items: center;
  container-type: size;
}
#sheet {
  position: relative;
  aspect-ratio: var(--ratio);
  width: min(100cqw, 100cqh * var(--ratio));
  box-shadow: 0 2px 6px #38261024, 0 10px 24px #38261014;
}
#scan, #regions, #markers { position: absolute; inset: 0; width: 100%; height: 100% }
polygon { fill: transparent; cursor: zoom-in; vector-effect: non-scaling-stroke }
polygon:focus-visible, polygon:hover {
  fill: #fff6db26;
  stroke: #fffaf0;
  stroke-width: 3;
  outline: none;
  filter: drop-shadow(0 0 2px #4e291c);
}
#markers { pointer-events: none; overflow: hidden }
#markers span {
  position: absolute;
  transform: translate(-50%, -50%);
  width: clamp(20px, 4.5cqw, 32px);
  aspect-ratio: 1;
  background: var(--rust);
  border: 2px solid #fff9ee;
  border-radius: 50%;
  box-shadow: 0 1px 5px #31251866;
}
#markers span::before, #markers span::after {
  content: '';
  position: absolute;
  inset: calc(50% - 1px) 25%;
  background: #fff9ee;
}
#markers span::after { transform: rotate(90deg) }
footer, .tools { padding: .8rem 0; gap: 1rem; color: var(--rust) }
#language {
  display: flex;
  padding: 2px;
  gap: 2px;
  background: #e9e2d6;
  border-radius: 8px;
  font: 650 .8rem/1 system-ui, sans-serif;
  color: #574e40;
}
#language button { min-width: 37px; min-height: 32px; padding: 0 .45rem }
#language button[aria-pressed="true"] { background: #fffaf0; color: var(--rust); box-shadow: 0 1px 3px #64341f26 }
dialog {
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  border: 0;
  padding: 0 3vw;
  background: #211f1c;
  color: #fffaf0;
}
dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto }
.top { padding: .8rem 0 }
h2 { font-size: clamp(1.2rem, 3vw, 1.7rem); max-height: 22vh; overflow: auto; white-space: pre-line }
.tools { color: inherit }
#hint { margin: -.3rem 0 .8rem; font-size: .82rem; text-align: center; color: #d6cbba }
dialog button:hover:enabled, a:hover { background: #ffffff1f }
#frame { display: flex; overflow: auto }
#original { margin: auto; max-width: 100%; max-height: 100%; object-fit: contain; cursor: zoom-in }
#frame.actual #original { max-width: none; max-height: none; flex: none; cursor: zoom-out }
@media (max-width: 620px) {
  header { flex-direction: column; text-align: center; padding-bottom: .65rem }
  footer, .tools { gap: .4rem; font-size: .85rem; padding: .65rem 0; flex-wrap: wrap }
  footer button, .tools > * { gap: .35rem; padding: 0 .25rem }
}
@media (max-width: 515px) {
  footer { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .15rem }
  footer button { line-height: 1.15 }
  footer #language { grid-column: 1 / -1; justify-self: center }
  footer #page:only-of-type { grid-column: 1 / -1 }
  #toggle[hidden] + #page { grid-column: 1 / -1 }
}
@media (max-height: 500px) {
  header, .top, footer, .tools { padding: 3px 0 }
  header { flex-direction: row; text-align: left }
  h1 { font-size: 1.3rem }
  main { margin-top: 6px }
}
`

const paths={
  book:'M12 5C8 3 5 3 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-3-1-6-1-10 1v15M5 8h4m-4 3h4m6-3h4m-4 3h4',
  add:'M12 5v14M5 12h14',min:'M5 12h14',close:'m6 6 12 12M6 18 18 6',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',
  up:'m6 15 6-6 6 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  save:'M4 3h12l5 5v13H3V3Zm3 0v7h9V3M7 21v-7h10v7',
  upload:'M12 16V4M7 9l5-5 5 5M3 16v5h18v-5',
  open:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',
  edit:'M16 4l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15Z',
  check:'m4 12 5 5L20 6',
  scan:'M9 3H4v5m11-5h5v5M4 16v5h5m11-5v5h-5M2 12h20',
  draw:'M5 4h3m4 0h3m4 0h1v3m0 4v3M4 8v3m0 4v4h4m4 0h2m5-4v7m-3.5-3.5h7',
  focus:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6',
  undo:'M9 5 4 10l5 5M4 10h10c5 0 7 3 7 8',
  link:'m9 15 6-6m-5-2 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 1 1-7-7l3-3',
  unlink:'m4 4 3 3m10 10 3 3M5 12l-2 2a5 5 0 0 0 7 7l2-2m0-14 2-2a5 5 0 0 1 7 7l-2 2M8 16l2-2m4-4 2-2',
  swap:'M4 8h16M16 4l4 4-4 4M20 16H4m4-4-4 4 4 4',
  photo:'M3 4h18v16H3zM3 16l6-6 6 6 2-2 4 4M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  layers:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  delete:'M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
  more:'M5 12h.2M12 12h.2M19 12h.2',
  arrow:'M4 12h15m-6-6 6 6-6 6',
  refresh:'M20 4v6h-6m6 0a8 8 0 1 0-1 7',
  alert:'M12 3 2 21h20ZM12 10v4m0 3v.2',
  checkall:'m2 12 5 5L18 6m-6 10 2 2 8-9'
}
export function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.classList.add('icon')
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',paths[name]||'')
  if(name==='more') path.setAttribute('stroke-width','3.5')
  svg.append(path)
  return svg
}

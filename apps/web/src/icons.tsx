const paths = {
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8m8 0a4 4 0 0 1 0 8',
  home:'m3 10 9-7 9 7v10h-6v-6H9v6H3z',
  book:'M4 4h14a2 2 0 0 1 2 2v14H6a2 2 0 0 1 0-4h14M6 16V4',
  sliders:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-7 2v4',
  details:'M4 4h16v16H4zM14 4v16',
  focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  copy:'M8 8h12v13H8zM4 16H3V3h12v1',refresh:'M4 11a8 8 0 1 1 2 7M4 4v7h7',
  plus:'M12 5v14M5 12h14', close:'M6 6l12 12M18 6 6 18', menu:'M3 6h18M3 12h18M3 18h18',
  chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 3v-3a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2Z',
  prompt:'m7 5-6 7 6 7m10-14 6 7-6 7M14 4l-4 16', arrow:'M4 12h16m-6-6 6 6-6 6',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',send:'M12 20V4m-7 7 7-7 7 7',
  stop:'M6 6h12v12H6z',edit:'M4 16 16 4l4 4L8 20H4zM13 7l4 4',
  branch:'M6 3v14m0-4c0-6 12 0 12-7M3 20h6v-4H3zM15 3h6v4h-6z',
  undo:'M3 10h11a6 6 0 0 1 0 12M9 4l-6 6 6 6',spark:'M12 2q1 9 10 10-9 1-10 10Q11 13 2 12 11 11 12 2Z',
  swap:'M3 8h17l-5-5M21 16H4l5 5', globe:'M2 12h20M12 2a10 10 0 1 0 .01 0M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  anchor:'M12 6v15M4 13q0 6 8 8 8-2 8-8M8 9h8M12 2a2 2 0 1 0 .01 0'
}
export function Icon({name}:{name:keyof typeof paths}) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={name==='stop'?'currentColor':'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export function Brand(){
  return <svg aria-hidden="true" width="30" height="36" viewBox="0 0 30 36">
    <path fill="#f3d2a5" d="M15 0 28 12 15 35 2 12Z"/>
    <path fill="#b16c51" d="m2 12 13 23-4-21Z"/><path fill="#df9765" d="M11 14 15 0 2 12Z"/>
    <path fill="#884d48" d="M15 35 28 12l-9 2Z"/><path fill="#d28b5a" d="m11 14 4 21 4-21Z"/>
  </svg>
}

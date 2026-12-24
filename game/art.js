/* Original vector cast: four differently equipped night-shift couriers. */
function courierPortrait(name, mood = 'neutral') {
  const bots = {
    Sprint: {shell:'#d7eb83', dark:'#72935b', light:'#f3f8bd', visor:'#234646', badge:'S', gear:'wing'},
    Margin: {shell:'#f6b38b', dark:'#a95f54', light:'#ffe3b4', visor:'#553741', badge:'M', gear:'headset'},
    Tactic: {shell:'#9fe0bf', dark:'#4c907c', light:'#d6ffdb', visor:'#234950', badge:'T', gear:'antenna'},
    'Tactic v2': {shell:'#9fe0bf', dark:'#4c907c', light:'#d6ffdb', visor:'#234950', badge:'T', gear:'antenna'},
    'Fixed Random': {shell:'#e8c28c', dark:'#987354', light:'#fff0bc', visor:'#41444a', badge:'R', gear:'aerial'},
    Reserve: {shell:'#c3c5ed', dark:'#6b719d', light:'#f0edff', visor:'#353c58', badge:'V', gear:'headset'},
    Dispatch: {shell:'#f3d083', dark:'#ad8046', light:'#fff0b1', visor:'#414553', badge:'D', gear:'wing'}
  };
  const b=bots[name] || bots.Sprint;
  const gear = {
    wing:'<path d="M40 72 8 47 17 100 43 108M160 72l32-25-9 53-26 8"/><path d="M20 73l17 12M180 73l-17 12" fill="none" stroke="#f9e8ac" stroke-width="3"/>',
    headset:'<path d="M39 73Q16 62 19 91q2 27 24 20M161 73q23-11 20 18-2 27-24 20"/><path d="M32 70q4-49 68-52t68 52" fill="none" stroke-width="7"/><path d="M168 106q-3 27-29 26" fill="none" stroke-width="4"/><circle cx="135" cy="132" r="5" fill="#f9da9d"/>',
    antenna:'<path d="M24 67h25v43H24zM151 67h25v43h-25z"/><path d="M124 31l12-20" fill="none" stroke-width="6"/><circle cx="138" cy="8" r="7" fill="#f9da9d"/>',
    aerial:'<path d="M35 75 20 50 23 104l20 4M165 75l15-25-3 54-20 4"/><path d="M99 29V9" fill="none" stroke-width="6"/><circle cx="99" cy="8" r="6" fill="#f9da9d"/>'
  }[b.gear];
  const mouth = mood==='win' ? 'M85 112q15 17 30 0' : mood==='lose' ? 'M87 116q13-9 26 0' : 'M88 113q12 7 24 0';
  const eyes = mood==='win' ? 'M70 93l8-5 8 5M114 93l8-5 8 5' : mood==='lose' ? 'M69 91l17 4M114 95l17-4' : 'M70 92h15M115 92h15';
  return `<svg class="portrait" viewBox="0 0 200 210" role="img" aria-label="${name} courier robot"><ellipse cx="100" cy="200" rx="76" ry="7" fill="#071a23" opacity=".6"/><g stroke="#172e30" stroke-width="4" stroke-linejoin="round" fill="${b.dark}">${gear}<path d="M27 194q4-43 42-52h62q38 9 42 52l-4 9H31z"/><path d="M40 178l15-18 17 7-5 32H39zM160 178l-15-18-17 7 5 32h28z" fill="${b.shell}"/><path d="M47 77q0-54 53-56 53 2 53 56v40q0 40-53 42-53-2-53-42z" fill="${b.shell}"/><path d="M47 76q0-54 53-55 53 1 53 55-17-9-53-9t-53 9z" fill="${b.dark}"/><path d="M54 65q4-32 35-37" fill="none" stroke="${b.light}" stroke-width="4" opacity=".8"/><rect x="57" y="75" width="86" height="54" rx="21" fill="${b.visor}"/><path d="${eyes}" fill="none" stroke="${b.light}" stroke-width="6" stroke-linecap="round"/><path d="${mouth}" fill="none" stroke="${b.light}" stroke-width="4" stroke-linecap="round"/><path d="M71 150 100 172 129 150l8 15-37 26-37-26z" fill="${b.light}"/><circle cx="100" cy="189" r="12" fill="${b.shell}"/></g><path d="M65 81q15-6 30-3l-10 5-20 3zM130 79q7 2 9 8l-8-3z" fill="#fff" opacity=".5"/><g fill="${b.light}"><circle cx="54" cy="132" r="3"/><circle cx="146" cy="132" r="3"/><circle cx="39" cy="191" r="3"/><circle cx="161" cy="191" r="3"/></g><circle cx="100" cy="54" r="4" fill="${mood==='win'?'#d6ff9a':mood==='lose'?'#ffc27f':'#a9f5d6'}"/><path d="M53 108q-1 22 11 31M147 108q1 22-11 31" fill="none" stroke="${b.light}" stroke-width="3" opacity=".7"/><text x="100" y="194" text-anchor="middle" font-size="13" font-weight="900" fill="#172e30">${b.badge}</text></svg>`;
}
function parcelArt() {
  return `<svg class="parcel" viewBox="0 0 220 190" role="img" aria-label="Taped delivery parcel on a conveyor"><ellipse cx="110" cy="174" rx="92" ry="10" fill="#061a24" opacity=".6"/><path d="M18 165h184v16H18z" fill="#496b6c" stroke="#152e30" stroke-width="4"/><path d="M31 173h155" stroke="#acd5c2" stroke-width="3" stroke-dasharray="8 7"/><path d="M27 55 110 18l84 37-84 43z" fill="#f9db9d" stroke="#152e30" stroke-width="5" stroke-linejoin="round"/><path d="M27 55v87l83 32V98z" fill="#dfa36a" stroke="#152e30" stroke-width="5" stroke-linejoin="round"/><path d="M194 55v87l-84 32V98z" fill="#bd7c54" stroke="#152e30" stroke-width="5" stroke-linejoin="round"/><path d="M77 33 161 73v21L76 53z" fill="#fff0ba" stroke="#152e30" stroke-width="3"/><path d="M123 113 180 88v38l-57 25z" fill="#f8f1d7" stroke="#152e30" stroke-width="3"/><path d="m131 117 34-15m-34 22 22-10m-22 18 31-14" stroke="#152e30" stroke-width="3"/><path d="m42 124 26 10m-26-3 18 8" stroke="#8d5836" stroke-width="3"/><path d="M31 59v78" stroke="#ffe3af" stroke-width="3" opacity=".6"/></svg>`;
}

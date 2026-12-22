/* Original vector portraits for the four delivery bots and their shared parcel. */
function courierPortrait(name) {
  const variants = {
    'Sprint': {body:'#d5fa73', shade:'#83ae42', glass:'#1e5243', accent:'#f6d36e', ears:'wing', badge:'S'},
    'Margin': {body:'#ffb58d', shade:'#cf745a', glass:'#653d3b', accent:'#ffe5aa', ears:'round', badge:'M'},
    'Tactic': {body:'#aee88e', shade:'#5aa679', glass:'#24564e', accent:'#d4f8cc', ears:'square', badge:'T'},
    'Tactic v2': {body:'#aee88e', shade:'#5aa679', glass:'#24564e', accent:'#d4f8cc', ears:'square', badge:'T'},
    'Fixed Random': {body:'#efbc82', shade:'#a87053', glass:'#46524e', accent:'#f4e79b', ears:'antenna', badge:'R'}
  };
  const v = variants[name] || variants.Sprint;
  const ears = v.ears === 'wing' ? '<path d="M39 67 9 40 17 91 40 100M161 67 191 40 183 91 160 100"/>' :
    v.ears === 'round' ? '<circle cx="32" cy="85" r="25"/><circle cx="168" cy="85" r="25"/>' :
    v.ears === 'square' ? '<path d="M20 60h26v44H20zM154 60h26v44h-26z"/>' :
    '<path d="M38 70 22 45 26 98 43 100M162 70 178 45 174 98 157 100"/><path d="M100 41V18" stroke-width="8"/><circle cx="100" cy="14" r="8"/>';
  return `<svg class="portrait" viewBox="0 0 200 210" role="img" aria-label="${name} courier robot"><g stroke="#152e28" stroke-width="5" stroke-linejoin="round" fill="${v.shade}">${ears}<path d="M28 190q6-43 45-50h54q39 7 45 50v15H28z"/><path d="M47 75q0-51 53-53t53 53v43q0 39-53 39t-53-39z" fill="${v.body}"/><path d="M47 76q1-54 53-54t53 54l-11-5q-42-15-84 0z" fill="${v.shade}"/><rect x="58" y="76" width="84" height="48" rx="19" fill="${v.glass}"/><path d="M70 91h15M115 91h15" stroke="${v.accent}" stroke-width="7" stroke-linecap="round"/><path d="M89 110q11 8 22 0" fill="none" stroke="${v.accent}" stroke-width="4" stroke-linecap="round"/><path d="M73 149 100 170 127 149l9 17-36 25-36-25z" fill="${v.accent}"/><circle cx="100" cy="188" r="12" fill="${v.body}"/><path d="M57 47q43-20 86 0" fill="none" stroke="${v.accent}" stroke-width="5"/><path d="M38 177h18M144 177h18" fill="none" stroke="${v.accent}"/></g><text x="100" y="193" text-anchor="middle" font-size="13" font-weight="900" fill="#152e28">${v.badge}</text></svg>`;
}
function parcelArt() {
  return `<svg class="parcel" viewBox="0 0 220 190" role="img" aria-label="Illustrated taped parcel"><path d="M27 57 110 18l84 39-84 44z" fill="#f7d68c" stroke="#17352d" stroke-width="5" stroke-linejoin="round"/><path d="M27 57v87l83 36v-79z" fill="#e6a962" stroke="#17352d" stroke-width="5" stroke-linejoin="round"/><path d="M194 57v87l-84 36v-79z" fill="#c7864e" stroke="#17352d" stroke-width="5" stroke-linejoin="round"/><path d="M77 34 161 75 161 96 76 54z" fill="#fff0b6" stroke="#17352d" stroke-width="3"/><path d="M124 116 177 90v35l-53 26z" fill="#f7f1d9" stroke="#17352d" stroke-width="3"/><path d="M133 119l31-15M133 126l20-10M133 134l27-13" stroke="#17352d" stroke-width="3"/><path d="m43 126 26 11m-26-4 18 8" stroke="#8d5836" stroke-width="3"/></svg>`;
}

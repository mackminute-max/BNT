// Ordinary management cards for the Series-close slot (v2 format: every choice costs something).
// Codex brief X2 adds about 25 here. Format: docs/events-content-schema.md.
export const MANAGEMENT_CARDS = Object.freeze({
  brokenGate: {title: 'The Broken Gate', requires: ['beast'], location: 'HS',
    text: 'Something hit the paddock gate hard in the night. The hinge is sheared and the timber is split through.',
    choices: [
      {label: 'Rebuild it properly (90 Gold)', cost: 90, text: 'New oak, iron straps, a lock the size of your fist. The beasts sleep.'},
      {label: 'Lash it shut and hope', risk: {chance: 60,
        win: [['beasts', -5]], winText: 'It holds. Barely. The beasts spend the week jumpy.',
        lose: [['injure', 'beast', 'Minor'], ['status', 'race', 'incident.beast-spooked', 1, 1]],
        loseText: 'It gives way at midnight. One beast is cut on the timber, and the other has not settled since.'}},
      {label: 'Put your Security Specialist on night watch', requires: ['staff:Security Specialist'], effects: [['beasts', -3]],
        text: 'The watch turns the beasts back from the gate twice. No harm done, and very little sleep had.'},
    ]},
});

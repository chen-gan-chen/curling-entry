// Ember & Ice Curling Club — every tuning number, colour and sheet measurement in one place.
// The rink is drawn top-down on a fixed 1280x720 logical stage; the renderer scales it to the
// window, so physics and rules never depend on the screen size. All distances are stage pixels,
// chosen so a draw to the button feels like a real sheet: long slide, late curl, honest weight.

export const STAGE = { width: 1280, height: 720 };
export const STEP = 1 / 120; // physics sub-step: collisions stay clean at takeout weight

// The sheet of ice. The house (target rings) sits near the top, the hack near the bottom.
export const SHEET = {
  left: 408,
  right: 872,
  top: 26,
  bottom: 694,
  centreX: 640,
  houseY: 196, // tee line: centre of the house
  hogY: 452, // a thrown stone must cross this line to stay in play
  backY: 44, // a stone wholly past this line is out
  hackY: 652, // where every stone is delivered from
  ring12: 152, // outer ring radius (the "12-foot")
  ring8: 102,
  ring4: 52,
  button: 17,
};

export const STONE = {
  radius: 17,
  friction: 72, // px/s^2 of ice friction on an unswept stone
  sweptFriction: 0.36, // sweeping cuts friction to this fraction: the stone runs farther
  sweptCurl: 0.32, // sweeping also holds the stone straighter: curl falls to this fraction
  restitution: 0.93, // stone-on-stone bounce; granite is lively but not a billiard ball
  stopSpeed: 4, // below this a stone is at rest
  stonesPerEnd: 8, // per team, alternating, hammer team throws last
};

// Delivery weight: power 0..1 maps to launch speed. Draw weight sits near the middle of the
// meter, a firm takeout near the top, so the meter teaches the sport's own vocabulary.
export const WEIGHT = {
  minSpeed: 130,
  maxSpeed: 540,
  drawSpeed: 228, // reaches the button unswept from the hack
  guardSpeed: 178, // stops in front of the house
  takeoutSpeed: 415, // firm hit weight
  chargeSeconds: 1.5, // hold to fill the meter; it then holds at full, never wraps
};

// Curl: sideways acceleration from the turn put on the handle. It grows as the stone slows,
// which is why a curling stone bends late — the last metres do most of the turning.
export const CURL = { base: 4, late: 700, knee: 90 };

// Warm cabin / vintage poster palette: pine boards, cream ice, ember red against deep teal.
export const PALETTE = {
  cabinDark: '#3a2417',
  cabin: '#5a3a22',
  cabinLight: '#7a5230',
  plankLine: '#4a2e1b',
  cream: '#f6ead2',
  parchment: '#efe0c0',
  ink: '#33241a',
  ember: '#c8432b', // your stones
  emberDark: '#93301e',
  teal: '#1f6f6b', // rival stones
  tealDark: '#144f4c',
  brass: '#d9a441',
  ice: '#eef3ec',
  iceShade: '#dde8dd',
  iceLine: '#9db8a8',
  ringRed: '#c8432b',
  ringBlue: '#2e5f7a',
  shadow: 'rgba(51,36,26,0.28)',
};

export const FONT = {
  poster: 'Georgia, "Times New Roman", serif',
  body: '"Trebuchet MS", Verdana, sans-serif',
};

export const TEAMS = [
  { id: 0, name: 'Ember', short: 'YOU', colour: PALETTE.ember, dark: PALETTE.emberDark },
  { id: 1, name: 'Pine', short: 'CPU', colour: PALETTE.teal, dark: PALETTE.tealDark },
];

// Difficulty is mostly honesty of execution: aim error, weight error and sweeping judgement.
export const DIFFICULTY = {
  club: { label: 'Club Night', aimError: 0.021, weightError: 0.055, sweepSkill: 0.45, plan: 0.55 },
  pro: { label: 'Bonspiel Pro', aimError: 0.010, weightError: 0.028, sweepSkill: 0.75, plan: 0.85 },
  champion: { label: 'Champion', aimError: 0.0045, weightError: 0.013, sweepSkill: 0.95, plan: 1 },
};

export const END_CHOICES = [4, 6, 8];

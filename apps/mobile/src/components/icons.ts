// Pickld icon name → Phosphor icon (phosphoricons.com, MIT). Drawn from the Phosphor icon font, never SVG; after
// adding or changing one, run `uv run --with fonttools scripts/icon-font.py` to rebuild the trimmed fonts.
// `today` is the Pickld "P" from the logo, an image rather than a glyph (Joff).
export const icons = {
  back: 'caret-left',
  chevronRight: 'caret-right',
  chevronDown: 'caret-down',
  arrowUp: 'arrow-up',
  chevronUpDown: 'caret-up-down',
  close: 'x',
  check: 'check',
  plus: 'plus',
  search: 'magnifying-glass',
  pin: 'map-pin',
  more: 'dots-three',
  grip: 'dots-six-vertical',
  download: 'download-simple',
  share: 'export',
  // Moment preview's action bar (QA item 3): a pencil for Edit, a bin for Delete.
  edit: 'pencil-simple',
  trash: 'trash',
  link: 'link',
  lock: 'lock',
  // Moment visibility (D-48): Everyone is a globe, Readers two people; Only me is the lock.
  globe: 'globe',
  readers: 'users',
  // Discover (D-101): a compass, the Discover tab.
  compass: 'compass',
  warning: 'warning',
  // People Mika reads (design study #12): why these people, and how to leave suggestions.
  info: 'info',
  retry: 'arrow-clockwise',
  clock: 'clock',
  wifiOff: 'wifi-slash',
  settings: 'gear',
  // Tab bar
  today: 'logo',
  capture: 'camera',
  // A hashtag: moments are the slot hashtags (#morning, #ootd…) (D-109).
  moments: 'hash',
  jars: 'jar',
  myDays: 'calendar-blank',
  // The Stickers page (D-61).
  stickers: 'smiley-sticker',
  // Moment slots
  whereami: 'map-pin',
  mebusywith: 'hand-pointing',
  whoamiwith: 'users-three',
  ootd: 'coat-hanger',
  selfie: 'user',
  morning: 'sun-horizon',
  afternoon: 'sun',
  evening: 'moon',
  // Camera
  flash: 'lightning',
  // Paste and Scan QR on Sign up and Waiting (INV-06).
  paste: 'clipboard',
  scan: 'scan',
  flashOff: 'lightning-slash',
  flip: 'camera-rotate',
  gallery: 'images',
  cameraOff: 'camera-slash',
  // Crop
  rotate: 'arrow-counter-clockwise',
  rotateRight: 'arrow-clockwise',
  crop: 'crop',
  mirror: 'flip-horizontal',
  fit: 'corners-out',
  reset: 'arrow-u-up-left',
  zoomOut: 'magnifying-glass-minus',
  zoomIn: 'magnifying-glass-plus',
  alignLeft: 'text-align-left',
  alignCenter: 'text-align-center',
  // A speech bubble, its tail on the left; the bubble tool's Flip button mirrors it for the right.
  bubbleTail: 'chat',
  // Moment options
  caption: 'text-t',
  star: 'star',
  sparkle: 'sparkle',
  photo: 'image',
  grid: 'squares-four',
  fingerprint: 'fingerprint',
  bell: 'bell',
  heart: 'heart',
  comment: 'chat-circle',
  mail: 'envelope-simple',
  send: 'paper-plane-tilt',
  // Invite page (INV-07): show or hide a code, and its QR.
  eye: 'eye',
  eyeOff: 'eye-slash',
  qr: 'qr-code',
  // My profile's menu button (Invite friends, Stickers, Settings), as on Instagram.
  menu: 'list',
  // The calm streak (0194): a sprout, never a flame; a paused streak during Take a break.
  streak: 'plant',
  pause: 'pause',
  // A reader's ··· on your Readers list: Remove reader and Block.
  userMinus: 'user-minus',
  block: 'prohibit',
} as const satisfies Record<string, string>;

export type IconName = keyof typeof icons;

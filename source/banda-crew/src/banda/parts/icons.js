/* assets/icons.js — BANDA V6 mockup · the ONLY icon set (director-owned; do not edit).
   24-grid line icons, drawn at 20 px, stroke 1.9, currentColor. No emoji is ever used as a UI icon:
   where the brief says a bolt, a flame or a thumb, use the icon of that name from this file.
   window.V6_ICONS.svg('bolt')             -> '<svg class="icon icon--bolt" …>…</svg>'
   window.V6_ICONS.svg('bolt', 'icon--lg') -> adds extra classes */
(function () {
  'use strict';
  var P = {
    /* ---- the five tabs ---- */
    lineup: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="3"/><path d="M3 10h18"/><path d="m9 15.5 2 2 4-4"/>',
    live: '<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4"/><path d="M4.9 4.9a10 10 0 0 0 0 14.2"/><path d="M19.1 4.9a10 10 0 0 1 0 14.2"/>',
    discover: '<path d="M13 2 4.6 12.6a.8.8 0 0 0 .63 1.3H11l-1 8.1 8.4-10.6a.8.8 0 0 0-.63-1.3H12z"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    /* ---- festival actions ---- */
    bolt: '<path d="M13 2 4.6 12.6a.8.8 0 0 0 .63 1.3H11l-1 8.1 8.4-10.6a.8.8 0 0 0-.63-1.3H12z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    'thumb-down': '<path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    star: '<polygon points="12 2.5 15 8.6 21.7 9.6 16.85 14.3 18 21 12 17.85 6 21 7.15 14.3 2.3 9.6 9 8.6 12 2.5"/>',
    swap: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    wave: '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    /* ---- live hub ---- */
    tap: '<path d="M19.4 8.6A8 8 0 1 0 20 12"/><rect x="16.6" y="7.4" width="5.4" height="4.6" rx="1.4"/><path d="M9 12a3 3 0 0 1 3-3"/>',
    cards: '<rect x="8" y="3" width="12" height="16" rx="2.4"/><path d="M4.5 7.2 6 18.4a2 2 0 0 0 2.2 1.7L12 19.7"/><path d="m14 8 1 2.2 2.3.3-1.7 1.6.4 2.3L14 13.3l-2 1.1.4-2.3-1.7-1.6 2.3-.3z"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.2"/>',
    stamp: '<path d="M5 22h14"/><path d="M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77Z"/><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    /* ---- chat ---- */
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    light: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    quote: '<path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    /* ---- me ---- */
    play: '<polygon points="7 4 20 12 7 20 7 4" fill="currentColor" stroke-linejoin="round"/>',
    pause: '<rect x="6" y="4" width="4.2" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.8" y="4" width="4.2" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2.5"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
    /* ---- meaning ---- */
    verified: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2.5"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/>',
    spark: '<path d="M12 3c.4 4.6 2.4 6.6 7 7-4.6.4-6.6 2.4-7 7-.4-4.6-2.4-6.6-7-7 4.6-.4 6.6-2.4 7-7Z"/><path d="M19 16.5v4"/><path d="M21 18.5h-4"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 16v-4.5"/><path d="M12 8h.01"/>',
    /* V10 SEAM · connect = a wristband with two NFC waves (the Tap a wristband button) */
    connect: '<path d="M13.9 11.1A6 6 0 1 0 14.5 14"/><rect x="11.8" y="10" width="4.4" height="3.8" rx="1.1"/><path d="M17.4 6.6a4.6 4.6 0 0 1 2 2"/><path d="M18.9 3.2a8.6 8.6 0 0 1 3 3"/>',
    band: '<path d="M19.4 8.6A8 8 0 1 0 20 12"/><rect x="16.6" y="7.4" width="5.4" height="4.6" rx="1.4"/>',
    eye_off: '<path d="M10.73 5.08A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13.2 13.2 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>',
    ban: '<circle cx="12" cy="12" r="9.5"/><path d="m5.3 5.3 13.4 13.4"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    /* ---- V4: the two new tabs ---- */
    activities: '<rect x="3" y="3" width="7.6" height="7.6" rx="2.2"/><rect x="13.4" y="3" width="7.6" height="7.6" rx="2.2"/><rect x="3" y="13.4" width="7.6" height="7.6" rx="2.2"/><path d="m13.8 17.4 2.3 2.3 4.5-4.9"/>',
    story: '<rect x="5.5" y="2.5" width="13" height="19" rx="3.4"/><path d="m10.4 9.2 4.6 2.8-4.6 2.8z" fill="currentColor" stroke-linejoin="round"/>',
    /* ---- V4: wristband entry ---- */
    scan: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><path d="M9 8.6a6 6 0 0 1 0 6.8"/><path d="M12.8 6a10 10 0 0 1 0 12"/><path d="M16.6 3.6a14 14 0 0 1 0 16.8"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><path d="M14 14h3v3h-3z"/><path d="M21 14v.01"/><path d="M21 21v-3.5"/><path d="M17.5 21H14"/>',
    unlock: '<rect width="18" height="11" x="3" y="11" rx="2.5"/><path d="M7 11V7a5 5 0 0 1 9.6-2"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    sliders: '<path d="M4 6h8"/><path d="M18 6h2"/><circle cx="15" cy="6" r="2.2"/><path d="M4 12h2"/><path d="M12 12h8"/><circle cx="9" cy="12" r="2.2"/><path d="M4 18h8"/><path d="M18 18h2"/><circle cx="15" cy="18" r="2.2"/>',
    /* ---- V4: tasks, Battle Pass, wallet ---- */
    task: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12.2 2.8 2.8L16 9.2"/>',
    'check-circle': '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.2 2.8 2.8L16 9.2"/>',
    coin: '<circle cx="12" cy="12" r="9.5"/><path d="M9.6 7.6v8.8h5.2"/>',
    wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16.5 14h.01" stroke-width="2.6"/>',
    fastlane: '<path d="m4.5 6 6 6-6 6"/><path d="m13 6 6 6-6 6"/>',
    crown: '<path d="m3 8 4.6 4L12 5l4.4 7L21 8l-1.9 10H4.9z"/><path d="M5 21.4h14"/>',
    tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.1" fill="currentColor" stroke="none"/>',
    /* ---- V4: Story studio and connectors ---- */
    image: '<rect x="3" y="3" width="18" height="18" rx="3.4"/><circle cx="9" cy="9" r="1.9"/><path d="m21 15-4.2-4.2a2 2 0 0 0-2.8 0L5 20"/>',
    wand: '<path d="m3 21 11.5-11.5"/><path d="m12.6 7.6 3.8 3.8"/><path d="M17.5 2.5v3.6"/><path d="M15.7 4.3h3.6"/><path d="M20.5 10.2v2.8"/><path d="M19.1 11.6h2.8"/><path d="M9.6 2.8v2.4"/><path d="M8.4 4h2.4"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 20 20"/><path d="M8.1 15.9 20 4"/>',
    edit: '<path d="M12 20h9"/><path d="M16.4 3.6a2.05 2.05 0 0 1 2.9 2.9L7.5 18.3 3 19.5l1.2-4.5z"/>',
    download: '<path d="M12 3v12"/><path d="m7 10.5 5 5 5-5"/><path d="M4 20h16"/>',
    tiktok: '<path d="M14 3v11.4a3.8 3.8 0 1 1-3.8-3.8"/><path d="M14 3c.4 2.7 2.1 4.5 5 4.9"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5.6"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none"/>',
    /* ---- V5: tabs and navigation ---- */
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    map: '<path d="M9 4 3.6 6.2a1 1 0 0 0-.6.9v12.4a.6.6 0 0 0 .84.56L9 18l6 2.5 5.4-2.2a1 1 0 0 0 .6-.9V5a.6.6 0 0 0-.84-.56L15 6.5z"/><path d="M9 4v14"/><path d="M15 6.5v14"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/><path d="M3 10h18"/><path d="M8 14.2h.01M12 14.2h.01M16 14.2h.01M8 17.6h.01M12 17.6h.01" stroke-width="2.4"/>',
    list: '<path d="M8.5 6.5h12"/><path d="M8.5 12h12"/><path d="M8.5 17.5h12"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="2.6"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
    external: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    upgrade: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12 4-4 4 4"/><path d="M12 8v8.5"/>',
    minus: '<path d="M5 12h14"/>',
    /* ---- V5: map controls ---- */
    locate: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><path d="M12 2.5v3"/><path d="M12 18.5v3"/><path d="M2.5 12h3"/><path d="M18.5 12h3"/>',
    'rotate-ccw': '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>',
    'rotate-cw': '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1l2.6 2.6"/><path d="M20.5 3.5v5h-5"/>',
    cube: '<path d="M12 2.8 20 7.2v9.6l-8 4.4-8-4.4V7.2z"/><path d="M4.2 7.4 12 11.8l7.8-4.4"/><path d="M12 11.8v9.2"/>',
    compass: '<circle cx="12" cy="12" r="9.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    route: '<circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><path d="M8.5 18.5h6a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7h6"/>',
    walk: '<circle cx="13" cy="4.5" r="1.9"/><path d="m8 21 2.6-6.4-2.1-2.4 1.5-5 3.4.6 2 3.4 3 1.2"/><path d="m12.6 14.4 2.4 2.2 1 4.4"/><path d="m9.9 7.3-3 1.5-.9 3"/>',
    accessible: '<circle cx="12" cy="4.5" r="1.9"/><path d="M12 8.5v5h4.5l2 5"/><path d="M8.5 10.5h7"/><path d="M9.5 12.6a5 5 0 1 0 6 6.6"/>',
    /* ---- V5: map markers ---- */
    exit: '<path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/><path d="M3 12h11"/><path d="m10 8 4 4-4 4"/>',
    wc: '<circle cx="7" cy="5" r="2"/><path d="M4.6 21v-6h-1l1.7-5.5h3.4L10.4 15h-1v6"/><circle cx="17" cy="5" r="2"/><path d="M14.6 21v-5.5h-1.1V11a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v4.5h-1.1V21"/>',
    food: '<path d="M5 3v7a2.5 2.5 0 0 0 5 0V3"/><path d="M7.5 3v18"/><path d="M17 21V3c-2.4 1-3.6 3.6-3.6 7 0 2 1.4 3 3.6 3"/>',
    bar: '<path d="M6 8h12l-1.4 11.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z"/><path d="M5 8h14"/><path d="m12 8 2.2-5.4 2.8.9"/>',
    water: '<path d="M12 2.8s6.5 6.4 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 9.2 12 2.8 12 2.8z"/><path d="M9.2 14.6a2.9 2.9 0 0 0 2.4 2.5"/>',
    tent: '<path d="M12 4 2.5 20h19z"/><path d="m12 12-3.6 8h7.2z"/><path d="m10 2.5 2 1.5 2-1.5"/>',
    van: '<path d="M2.5 7.5A1.5 1.5 0 0 1 4 6h9.5a1 1 0 0 1 1 1v10h-12z"/><path d="M14.5 9.5h3.6a1 1 0 0 1 .82.42L21.5 13.5V17h-7"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/><path d="M5.5 9.5h5"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M8 18v2.5"/><path d="M16 18v2.5"/><path d="M7.5 14.5h.01M16.5 14.5h.01" stroke-width="2.6"/><path d="M8 6.5h8"/>',
    parking: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9.5 17V7h3.6a3 3 0 0 1 0 6H9.5"/>',
    shower: '<path d="M5 21V7a4 4 0 0 1 7.6-1.7"/><path d="m9.5 9.5 6.9-3.9a4 4 0 0 0-6.9 3.9z"/><path d="M14 12.5v.01M17 11v.01M16.5 15v.01M19.5 13.5v.01M19 17.5v.01M14.5 16.5v.01" stroke-width="2.2"/>',
    medical: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 7.5v9"/><path d="M7.5 12h9"/>',
    wheel: '<circle cx="12" cy="10.5" r="7.5"/><path d="M12 3v15"/><path d="M4.5 10.5h15"/><path d="m6.7 5.2 10.6 10.6"/><path d="m17.3 5.2-10.6 10.6"/><path d="m8.5 21.5 3.5-11 3.5 11"/><path d="M6.5 21.5h11"/>',
    planet: '<circle cx="12" cy="12" r="6"/><path d="M5.2 15.3C2.4 17.5 1.3 19.4 2.3 20.4c1.6 1.6 7.4-1 12.9-5.7S23.9 5.300 22.300 3.700c-.9-.9-3-.3-5.600 1.300"/>',
    /* ---- V5: the four new games ---- */
    target: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M8.5 21h7"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="3.4"/><path d="M9 3v18"/><path d="M15 3v18"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    radar: '<path d="M12 12 18.4 5.6"/><path d="M19.1 4.9A10 10 0 1 0 22 12"/><path d="M16.2 7.8A6 6 0 1 0 18 12"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    /* ---- V6 additions ---- */
    'thumb-up': '<path d="M7 10v11"/><path d="M15 5.9 14 10h5.8a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 18.4 21H7V10l4-8a2.5 2.5 0 0 1 2.5 2.5c0 .5-.2 1-.5 1.4Z"/><path d="M7 10H4a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
    send: '<path d="M21.5 2.5 11 13"/><path d="m21.5 2.5-6.6 19-3.9-8.5-8.5-3.9z"/>',
    more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.3-4.3"/>',
    /* ---- status bar (filled glyphs) ---- */
    signal: '<g fill="currentColor" stroke="none"><rect x="2" y="15" width="3.6" height="5" rx="1"/><rect x="7.6" y="11.5" width="3.6" height="8.5" rx="1"/><rect x="13.2" y="8" width="3.6" height="12" rx="1"/><rect x="18.8" y="4.5" width="3.6" height="15.5" rx="1"/></g>',
    wifi: '<g fill="none" stroke-width="2.4"><path d="M2.5 9.5a14 14 0 0 1 19 0"/><path d="M6 13.4a9 9 0 0 1 12 0"/></g><circle cx="12" cy="17.6" r="1.9" fill="currentColor" stroke="none"/>',
    battery: '<rect x="1.5" y="7" width="19" height="10.5" rx="3.2" stroke-width="1.3" opacity=".5"/><rect x="3.3" y="8.8" width="13.5" height="6.9" rx="1.7" fill="currentColor" stroke="none"/><path d="M22.3 10.6v3.3" stroke-width="1.6" opacity=".5"/>'
  };
  function svg(name, extra) {
    var body = P[name];
    if (!body) { body = P.info; }
    return '<svg class="icon icon--' + name + (extra ? ' ' + extra : '') + '" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  window.V6_ICONS = { names: Object.keys(P), svg: svg };
})();

// Bundled art for the starter packs: the free ones (Everyday, Stamps, The Eight) and the earned Milestones, one PNG
// per sticker at repo-root assets/stickers/<pack>/<name>.png (the same files the photo worker serves), keyed by
// the catalog's asset_path. Bundled so a new phone draws them offline and from the first use (FR-STK-02). Every
// other pack is downloaded once and kept on the phone (remoteStickerArt.ts, D-131). Width and height are the PNG's
// pixels: the overlay's box takes the art's aspect.

/** `source` is the bundler's asset id (what `require` of an image returns). */
export type StickerArt = { source: number; width: number; height: number };

export const stickerArt: Readonly<Record<string, StickerArt>> = {
  'stickers/everyday/avocado.png': {
    source: require('../../../../../../assets/stickers/everyday/avocado.png'),
    width: 313,
    height: 360,
  },
  'stickers/everyday/bunny.png': {
    source: require('../../../../../../assets/stickers/everyday/bunny.png'),
    width: 285,
    height: 360,
  },
  'stickers/everyday/busy-bee.png': {
    source: require('../../../../../../assets/stickers/everyday/busy-bee.png'),
    width: 561,
    height: 234,
  },
  'stickers/everyday/cat.png': {
    source: require('../../../../../../assets/stickers/everyday/cat.png'),
    width: 316,
    height: 360,
  },
  'stickers/everyday/chick.png': {
    source: require('../../../../../../assets/stickers/everyday/chick.png'),
    width: 360,
    height: 341,
  },
  'stickers/everyday/dog.png': {
    source: require('../../../../../../assets/stickers/everyday/dog.png'),
    width: 325,
    height: 360,
  },
  'stickers/everyday/frog.png': {
    source: require('../../../../../../assets/stickers/everyday/frog.png'),
    width: 360,
    height: 330,
  },
  'stickers/everyday/heart.png': {
    source: require('../../../../../../assets/stickers/everyday/heart.png'),
    width: 360,
    height: 314,
  },
  'stickers/everyday/kain-tayo.png': {
    source: require('../../../../../../assets/stickers/everyday/kain-tayo.png'),
    width: 567,
    height: 234,
  },
  'stickers/everyday/kape-muna.png': {
    source: require('../../../../../../assets/stickers/everyday/kape-muna.png'),
    width: 636,
    height: 234,
  },
  'stickers/everyday/laban.png': {
    source: require('../../../../../../assets/stickers/everyday/laban.png'),
    width: 468,
    height: 234,
  },
  'stickers/everyday/lunch-break.png': {
    source: require('../../../../../../assets/stickers/everyday/lunch-break.png'),
    width: 681,
    height: 234,
  },
  'stickers/everyday/mango.png': {
    source: require('../../../../../../assets/stickers/everyday/mango.png'),
    width: 314,
    height: 360,
  },
  'stickers/everyday/merienda-time.png': {
    source: require('../../../../../../assets/stickers/everyday/merienda-time.png'),
    width: 768,
    height: 234,
  },
  'stickers/everyday/okay-lang.png': {
    source: require('../../../../../../assets/stickers/everyday/okay-lang.png'),
    width: 594,
    height: 234,
  },
  'stickers/everyday/petsa-de-peligro.png': {
    source: require('../../../../../../assets/stickers/everyday/petsa-de-peligro.png'),
    width: 840,
    height: 234,
  },
  'stickers/everyday/real-ako.png': {
    source: require('../../../../../../assets/stickers/everyday/real-ako.png'),
    width: 525,
    height: 234,
  },
  'stickers/everyday/rest-day.png': {
    source: require('../../../../../../assets/stickers/everyday/rest-day.png'),
    width: 537,
    height: 234,
  },
  'stickers/everyday/salamat.png': {
    source: require('../../../../../../assets/stickers/everyday/salamat.png'),
    width: 516,
    height: 234,
  },
  'stickers/everyday/same-old.png': {
    source: require('../../../../../../assets/stickers/everyday/same-old.png'),
    width: 564,
    height: 234,
  },
  'stickers/everyday/sana-all.png': {
    source: require('../../../../../../assets/stickers/everyday/sana-all.png'),
    width: 498,
    height: 234,
  },
  'stickers/everyday/strawberry.png': {
    source: require('../../../../../../assets/stickers/everyday/strawberry.png'),
    width: 306,
    height: 360,
  },
  'stickers/everyday/tulog-muna.png': {
    source: require('../../../../../../assets/stickers/everyday/tulog-muna.png'),
    width: 648,
    height: 234,
  },
  'stickers/everyday/ulam-check.png': {
    source: require('../../../../../../assets/stickers/everyday/ulam-check.png'),
    width: 657,
    height: 234,
  },
  'stickers/everyday/watermelon.png': {
    source: require('../../../../../../assets/stickers/everyday/watermelon.png'),
    width: 360,
    height: 344,
  },
  'stickers/milestones/jars-14-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-14-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-75-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-75-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-150-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-150-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-250-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-250-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-300-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-300-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-500-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-500-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/two-years-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/two-years-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-1000-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-1000-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/three-years-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/three-years-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-3-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-3-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-14-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-14-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-50-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-50-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-75-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-75-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-150-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-150-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-200-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-200-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-250-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-250-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-365-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-365-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-500-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-500-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/first-friend-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/first-friend-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/first-full-jar-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/first-full-jar-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jar-of-friends-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jar-of-friends-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-100-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-100-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-30-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-30-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/full-jars-7-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-7-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-100-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-100-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-200-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-200-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-30-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-30-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-50-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-50-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/jars-7-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-7-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/one-year-v2.png': {
    source: require('../../../../../../assets/stickers/milestones/one-year-v2.png'),
    width: 896,
    height: 1024,
  },
  'stickers/milestones/first-friend.png': {
    source: require('../../../../../../assets/stickers/milestones/first-friend.png'),
    width: 744,
    height: 252,
  },
  'stickers/milestones/first-full-jar.png': {
    source: require('../../../../../../assets/stickers/milestones/first-full-jar.png'),
    width: 753,
    height: 252,
  },
  'stickers/milestones/full-jar-of-friends.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jar-of-friends.png'),
    width: 966,
    height: 252,
  },
  'stickers/milestones/full-jars-100.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-100.png'),
    width: 759,
    height: 252,
  },
  'stickers/milestones/full-jars-30.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-30.png'),
    width: 717,
    height: 252,
  },
  'stickers/milestones/full-jars-7.png': {
    source: require('../../../../../../assets/stickers/milestones/full-jars-7.png'),
    width: 663,
    height: 252,
  },
  'stickers/milestones/jars-100.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-100.png'),
    width: 618,
    height: 252,
  },
  'stickers/milestones/jars-200.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-200.png'),
    width: 633,
    height: 252,
  },
  'stickers/milestones/jars-30.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-30.png'),
    width: 576,
    height: 252,
  },
  'stickers/milestones/jars-50.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-50.png'),
    width: 576,
    height: 252,
  },
  'stickers/milestones/jars-7.png': {
    source: require('../../../../../../assets/stickers/milestones/jars-7.png'),
    width: 516,
    height: 252,
  },
  'stickers/milestones/one-year.png': {
    source: require('../../../../../../assets/stickers/milestones/one-year.png'),
    width: 804,
    height: 252,
  },
  'stickers/stamps/100-real.png': {
    source: require('../../../../../../assets/stickers/stamps/100-real.png'),
    width: 1840,
    height: 632,
  },
  'stickers/stamps/approved.png': {
    source: require('../../../../../../assets/stickers/stamps/approved.png'),
    width: 1824,
    height: 632,
  },
  'stickers/stamps/behind-the-scenes.png': {
    source: require('../../../../../../assets/stickers/stamps/behind-the-scenes.png'),
    width: 2046,
    height: 448,
  },
  'stickers/stamps/big-day.png': {
    source: require('../../../../../../assets/stickers/stamps/big-day.png'),
    width: 2041,
    height: 876,
  },
  'stickers/stamps/date.png': {
    source: require('../../../../../../assets/stickers/stamps/date.png'),
    width: 498,
    height: 240,
  },
  'stickers/stamps/day-off.png': {
    source: require('../../../../../../assets/stickers/stamps/day-off.png'),
    width: 576,
    height: 240,
  },
  'stickers/stamps/day.png': {
    source: require('../../../../../../assets/stickers/stamps/day.png'),
    width: 747,
    height: 240,
  },
  'stickers/stamps/done.png': {
    source: require('../../../../../../assets/stickers/stamps/done.png'),
    width: 2035,
    height: 1072,
  },
  'stickers/stamps/first-time.png': {
    source: require('../../../../../../assets/stickers/stamps/first-time.png'),
    width: 1784,
    height: 632,
  },
  'stickers/stamps/good-day.png': {
    source: require('../../../../../../assets/stickers/stamps/good-day.png'),
    width: 1808,
    height: 632,
  },
  'stickers/stamps/grateful.png': {
    source: require('../../../../../../assets/stickers/stamps/grateful.png'),
    width: 1728,
    height: 632,
  },
  'stickers/stamps/hello.png': {
    source: require('../../../../../../assets/stickers/stamps/hello.png'),
    width: 2042,
    height: 1002,
  },
  'stickers/stamps/homebody.png': {
    source: require('../../../../../../assets/stickers/stamps/homebody.png'),
    width: 1920,
    height: 632,
  },
  'stickers/stamps/jar-number.png': {
    source: require('../../../../../../assets/stickers/stamps/jar-number.png'),
    width: 567,
    height: 240,
  },
  'stickers/stamps/keep-this.png': {
    source: require('../../../../../../assets/stickers/stamps/keep-this.png'),
    width: 1696,
    height: 632,
  },
  'stickers/stamps/lazy-day.png': {
    source: require('../../../../../../assets/stickers/stamps/lazy-day.png'),
    width: 1640,
    height: 632,
  },
  'stickers/stamps/long-day.png': {
    source: require('../../../../../../assets/stickers/stamps/long-day.png'),
    width: 1736,
    height: 632,
  },
  'stickers/stamps/no-filter.png': {
    source: require('../../../../../../assets/stickers/stamps/no-filter.png'),
    width: 642,
    height: 240,
  },
  'stickers/stamps/on-this-day.png': {
    source: require('../../../../../../assets/stickers/stamps/on-this-day.png'),
    width: 756,
    height: 240,
  },
  'stickers/stamps/ordinary-day.png': {
    source: require('../../../../../../assets/stickers/stamps/ordinary-day.png'),
    width: 2045,
    height: 561,
  },
  'stickers/stamps/out-and-about.png': {
    source: require('../../../../../../assets/stickers/stamps/out-and-about.png'),
    width: 2042,
    height: 524,
  },
  'stickers/stamps/payday.png': {
    source: require('../../../../../../assets/stickers/stamps/payday.png'),
    width: 2041,
    height: 891,
  },
  'stickers/stamps/photo-dump.png': {
    source: require('../../../../../../assets/stickers/stamps/photo-dump.png'),
    width: 795,
    height: 240,
  },
  'stickers/stamps/real-day.png': {
    source: require('../../../../../../assets/stickers/stamps/real-day.png'),
    width: 615,
    height: 240,
  },
  'stickers/stamps/sick-day.png': {
    source: require('../../../../../../assets/stickers/stamps/sick-day.png'),
    width: 1616,
    height: 632,
  },
  'stickers/stamps/time.png': {
    source: require('../../../../../../assets/stickers/stamps/time.png'),
    width: 546,
    height: 240,
  },
  'stickers/stamps/totoo.png': {
    source: require('../../../../../../assets/stickers/stamps/totoo.png'),
    width: 783,
    height: 240,
  },
  'stickers/stamps/travel-day.png': {
    source: require('../../../../../../assets/stickers/stamps/travel-day.png'),
    width: 1936,
    height: 632,
  },
  'stickers/stamps/unplanned.png': {
    source: require('../../../../../../assets/stickers/stamps/unplanned.png'),
    width: 1968,
    height: 632,
  },
  'stickers/stamps/weekend.png': {
    source: require('../../../../../../assets/stickers/stamps/weekend.png'),
    width: 1672,
    height: 632,
  },
  'stickers/stamps/win.png': {
    source: require('../../../../../../assets/stickers/stamps/win.png'),
    width: 2000,
    height: 1264,
  },
  'stickers/the-eight/afternoon-slump.png': {
    source: require('../../../../../../assets/stickers/the-eight/afternoon-slump.png'),
    width: 864,
    height: 234,
  },
  'stickers/the-eight/aral-muna.png': {
    source: require('../../../../../../assets/stickers/the-eight/aral-muna.png'),
    width: 588,
    height: 234,
  },
  'stickers/the-eight/bangon-na.png': {
    source: require('../../../../../../assets/stickers/the-eight/bangon-na.png'),
    width: 612,
    height: 234,
  },
  'stickers/the-eight/barkada.png': {
    source: require('../../../../../../assets/stickers/the-eight/barkada.png'),
    width: 522,
    height: 234,
  },
  'stickers/the-eight/bear-peace.png': {
    source: require('../../../../../../assets/stickers/the-eight/bear-peace.png'),
    width: 321,
    height: 360,
  },
  'stickers/the-eight/book-stack.png': {
    source: require('../../../../../../assets/stickers/the-eight/book-stack.png'),
    width: 360,
    height: 346,
  },
  'stickers/the-eight/camera.png': {
    source: require('../../../../../../assets/stickers/the-eight/camera.png'),
    width: 360,
    height: 309,
  },
  'stickers/the-eight/cat-cuddle.png': {
    source: require('../../../../../../assets/stickers/the-eight/cat-cuddle.png'),
    width: 360,
    height: 315,
  },
  'stickers/the-eight/chick-trio.png': {
    source: require('../../../../../../assets/stickers/the-eight/chick-trio.png'),
    width: 360,
    height: 320,
  },
  'stickers/the-eight/cozy-house.png': {
    source: require('../../../../../../assets/stickers/the-eight/cozy-house.png'),
    width: 360,
    height: 340,
  },
  'stickers/the-eight/deadline-mode.png': {
    source: require('../../../../../../assets/stickers/the-eight/deadline-mode.png'),
    width: 795,
    height: 234,
  },
  'stickers/the-eight/early-bird.png': {
    source: require('../../../../../../assets/stickers/the-eight/early-bird.png'),
    width: 573,
    height: 234,
  },
  'stickers/the-eight/egg-toast.png': {
    source: require('../../../../../../assets/stickers/the-eight/egg-toast.png'),
    width: 360,
    height: 356,
  },
  'stickers/the-eight/family-time.png': {
    source: require('../../../../../../assets/stickers/the-eight/family-time.png'),
    width: 648,
    height: 234,
  },
  'stickers/the-eight/good-morning.png': {
    source: require('../../../../../../assets/stickers/the-eight/good-morning.png'),
    width: 768,
    height: 234,
  },
  'stickers/the-eight/gym-fit.png': {
    source: require('../../../../../../assets/stickers/the-eight/gym-fit.png'),
    width: 489,
    height: 234,
  },
  'stickers/the-eight/haggard-pero-happy.png': {
    source: require('../../../../../../assets/stickers/the-eight/haggard-pero-happy.png'),
    width: 1017,
    height: 234,
  },
  'stickers/the-eight/halfway-there.png': {
    source: require('../../../../../../assets/stickers/the-eight/halfway-there.png'),
    width: 753,
    height: 234,
  },
  'stickers/the-eight/happy-laptop.png': {
    source: require('../../../../../../assets/stickers/the-eight/happy-laptop.png'),
    width: 360,
    height: 294,
  },
  'stickers/the-eight/hi-its-me.png': {
    source: require('../../../../../../assets/stickers/the-eight/hi-its-me.png'),
    width: 588,
    height: 234,
  },
  'stickers/the-eight/just-me.png': {
    source: require('../../../../../../assets/stickers/the-eight/just-me.png'),
    width: 489,
    height: 234,
  },
  'stickers/the-eight/map-pin.png': {
    source: require('../../../../../../assets/stickers/the-eight/map-pin.png'),
    width: 289,
    height: 360,
  },
  'stickers/the-eight/milk-tea.png': {
    source: require('../../../../../../assets/stickers/the-eight/milk-tea.png'),
    width: 243,
    height: 360,
  },
  'stickers/the-eight/nasa-bahay-lang.png': {
    source: require('../../../../../../assets/stickers/the-eight/nasa-bahay-lang.png'),
    width: 837,
    height: 234,
  },
  'stickers/the-eight/new-place.png': {
    source: require('../../../../../../assets/stickers/the-eight/new-place.png'),
    width: 648,
    height: 234,
  },
  'stickers/the-eight/night-owl.png': {
    source: require('../../../../../../assets/stickers/the-eight/night-owl.png'),
    width: 576,
    height: 234,
  },
  'stickers/the-eight/office-fit.png': {
    source: require('../../../../../../assets/stickers/the-eight/office-fit.png'),
    width: 564,
    height: 234,
  },
  'stickers/the-eight/owl.png': {
    source: require('../../../../../../assets/stickers/the-eight/owl.png'),
    width: 360,
    height: 342,
  },
  'stickers/the-eight/pahinga.png': {
    source: require('../../../../../../assets/stickers/the-eight/pahinga.png'),
    width: 510,
    height: 234,
  },
  'stickers/the-eight/pambahay.png': {
    source: require('../../../../../../assets/stickers/the-eight/pambahay.png'),
    width: 612,
    height: 234,
  },
  'stickers/the-eight/side-hustle.png': {
    source: require('../../../../../../assets/stickers/the-eight/side-hustle.png'),
    width: 636,
    height: 234,
  },
  'stickers/the-eight/siesta.png': {
    source: require('../../../../../../assets/stickers/the-eight/siesta.png'),
    width: 489,
    height: 234,
  },
  'stickers/the-eight/sleepy-moon.png': {
    source: require('../../../../../../assets/stickers/the-eight/sleepy-moon.png'),
    width: 333,
    height: 360,
  },
  'stickers/the-eight/sleepy-sloth.png': {
    source: require('../../../../../../assets/stickers/the-eight/sleepy-sloth.png'),
    width: 337,
    height: 360,
  },
  'stickers/the-eight/sneaker.png': {
    source: require('../../../../../../assets/stickers/the-eight/sneaker.png'),
    width: 360,
    height: 292,
  },
  'stickers/the-eight/sunglasses.png': {
    source: require('../../../../../../assets/stickers/the-eight/sunglasses.png'),
    width: 360,
    height: 193,
  },
  'stickers/the-eight/sunrise.png': {
    source: require('../../../../../../assets/stickers/the-eight/sunrise.png'),
    width: 360,
    height: 325,
  },
  'stickers/the-eight/traffic-again.png': {
    source: require('../../../../../../assets/stickers/the-eight/traffic-again.png'),
    width: 684,
    height: 234,
  },
  'stickers/the-eight/uwian-na.png': {
    source: require('../../../../../../assets/stickers/the-eight/uwian-na.png'),
    width: 558,
    height: 234,
  },
  'stickers/the-eight/walang-filter.png': {
    source: require('../../../../../../assets/stickers/the-eight/walang-filter.png'),
    width: 702,
    height: 234,
  },
  'stickers/the-eight/beach-day.png': {
    source: require('../../../../../../assets/stickers/the-eight/beach-day.png'),
    width: 917,
    height: 1024,
  },
  'stickers/the-eight/mountain-view.png': {
    source: require('../../../../../../assets/stickers/the-eight/mountain-view.png'),
    width: 1024,
    height: 730,
  },
  'stickers/the-eight/art-time.png': {
    source: require('../../../../../../assets/stickers/the-eight/art-time.png'),
    width: 1024,
    height: 808,
  },
  'stickers/the-eight/cooking.png': {
    source: require('../../../../../../assets/stickers/the-eight/cooking.png'),
    width: 1024,
    height: 861,
  },
  'stickers/the-eight/best-buds.png': {
    source: require('../../../../../../assets/stickers/the-eight/best-buds.png'),
    width: 1024,
    height: 891,
  },
  'stickers/the-eight/duck-family.png': {
    source: require('../../../../../../assets/stickers/the-eight/duck-family.png'),
    width: 1024,
    height: 498,
  },
  'stickers/the-eight/fresh-tee.png': {
    source: require('../../../../../../assets/stickers/the-eight/fresh-tee.png'),
    width: 912,
    height: 1024,
  },
  'stickers/the-eight/bucket-hat.png': {
    source: require('../../../../../../assets/stickers/the-eight/bucket-hat.png'),
    width: 1024,
    height: 722,
  },
  'stickers/the-eight/selfie-phone.png': {
    source: require('../../../../../../assets/stickers/the-eight/selfie-phone.png'),
    width: 1024,
    height: 982,
  },
  'stickers/the-eight/mirror-check.png': {
    source: require('../../../../../../assets/stickers/the-eight/mirror-check.png'),
    width: 685,
    height: 1024,
  },
  'stickers/the-eight/latte.png': {
    source: require('../../../../../../assets/stickers/the-eight/latte.png'),
    width: 990,
    height: 1024,
  },
  'stickers/the-eight/ice-cream.png': {
    source: require('../../../../../../assets/stickers/the-eight/ice-cream.png'),
    width: 546,
    height: 1024,
  },
  'stickers/the-eight/ramen.png': {
    source: require('../../../../../../assets/stickers/the-eight/ramen.png'),
    width: 1024,
    height: 962,
  },
  'stickers/the-eight/sleepy-stars.png': {
    source: require('../../../../../../assets/stickers/the-eight/sleepy-stars.png'),
    width: 1024,
    height: 1020,
  },
  'stickers/everyday/panda.png': {
    source: require('../../../../../../assets/stickers/everyday/panda.png'),
    width: 850,
    height: 1024,
  },
  'stickers/everyday/penguin.png': {
    source: require('../../../../../../assets/stickers/everyday/penguin.png'),
    width: 998,
    height: 1024,
  },
  'stickers/everyday/fox.png': {
    source: require('../../../../../../assets/stickers/everyday/fox.png'),
    width: 807,
    height: 1024,
  },
  'stickers/everyday/koala.png': {
    source: require('../../../../../../assets/stickers/everyday/koala.png'),
    width: 932,
    height: 1024,
  },
  'stickers/everyday/hamster.png': {
    source: require('../../../../../../assets/stickers/everyday/hamster.png'),
    width: 954,
    height: 1024,
  },
  'stickers/everyday/turtle.png': {
    source: require('../../../../../../assets/stickers/everyday/turtle.png'),
    width: 1024,
    height: 810,
  },
  'stickers/everyday/duckling.png': {
    source: require('../../../../../../assets/stickers/everyday/duckling.png'),
    width: 824,
    height: 1024,
  },
  'stickers/everyday/pineapple.png': {
    source: require('../../../../../../assets/stickers/everyday/pineapple.png'),
    width: 648,
    height: 1024,
  },
  'stickers/everyday/cherries.png': {
    source: require('../../../../../../assets/stickers/everyday/cherries.png'),
    width: 1024,
    height: 960,
  },
  'stickers/everyday/lemon.png': {
    source: require('../../../../../../assets/stickers/everyday/lemon.png'),
    width: 826,
    height: 1024,
  },
  'stickers/everyday/peach.png': {
    source: require('../../../../../../assets/stickers/everyday/peach.png'),
    width: 975,
    height: 1024,
  },
  'stickers/everyday/donut.png': {
    source: require('../../../../../../assets/stickers/everyday/donut.png'),
    width: 997,
    height: 1024,
  },
  'stickers/everyday/cupcake.png': {
    source: require('../../../../../../assets/stickers/everyday/cupcake.png'),
    width: 735,
    height: 1024,
  },
  'stickers/everyday/popsicle.png': {
    source: require('../../../../../../assets/stickers/everyday/popsicle.png'),
    width: 547,
    height: 1024,
  },
  'stickers/everyday/sunny.png': {
    source: require('../../../../../../assets/stickers/everyday/sunny.png'),
    width: 986,
    height: 1024,
  },
  'stickers/everyday/cloudy.png': {
    source: require('../../../../../../assets/stickers/everyday/cloudy.png'),
    width: 1024,
    height: 922,
  },
  'stickers/everyday/rainbow.png': {
    source: require('../../../../../../assets/stickers/everyday/rainbow.png'),
    width: 1024,
    height: 540,
  },
  'stickers/everyday/star.png': {
    source: require('../../../../../../assets/stickers/everyday/star.png'),
    width: 1024,
    height: 958,
  },
  'stickers/everyday/flower.png': {
    source: require('../../../../../../assets/stickers/everyday/flower.png'),
    width: 812,
    height: 1024,
  },
  'stickers/everyday/teddy.png': {
    source: require('../../../../../../assets/stickers/everyday/teddy.png'),
    width: 865,
    height: 1024,
  },
};

/** The art for a catalog asset_path, or undefined for a sticker this app version doesn't bundle. */
export function stickerArtFor(assetPath: string): StickerArt | undefined {
  return Object.prototype.hasOwnProperty.call(stickerArt, assetPath) ? stickerArt[assetPath] : undefined;
}

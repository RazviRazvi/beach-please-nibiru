/* Official festival photography (from beach-please.ro and nibiru.net, see DESIGN.md) in place of the mockup's venue photos.
   Only venue, stage and crowd pictures are swapped. Pictures that stand for people in the app (profiles, crews, avatars) stay
   the mockup's own, so no real festival-goer is shown as someone they are not. */
(function () {
  var M = window.V6_MEDIA;
  if (!M) return;
  [
    'photo_bp_wide', 'photo_bp_1', 'photo_bp_2', 'photo_bp_3', 'photo_bp_4',
    'photo_nibiru_wide', 'photo_nibiru_1', 'photo_nibiru_2', 'photo_nibiru_3', 'photo_nibiru_4',
    'photo_set_2', 'photo_set_5'
  ].forEach(function (key) { M[key] = '/photos/' + key + '.webp'; });
})();

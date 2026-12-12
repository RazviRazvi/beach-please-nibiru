# The Jackpot: automated UGC for artists

> "UGC-style videos for artists and their songs, made automatically for TikTok and Instagram."
> The brief's rule: no paid fans posting, no fake UGC.

BANDA's answer: every clip is real, filmed by a wristband-verified fan at a real set. The system turns those clips into the artist's content automatically, on the artist's own song, with the fan's consent, credit and reward.

## The loop

1. **The fan films the set**, then makes a story in BANDA (Activities › Story).
2. **Set tagging.** Each shot is matched to the set playing at that minute, from its time (and stage, when known) against the official schedule (`src/artist/tagging.ts`).
3. **Song tagging.** Videos are matched to the artist's official tracks by sound: onset envelopes and cross-correlation give the song and the position in it (`src/artist/audio.ts`). Photos get the song most likely playing at that minute of the set.
4. **The fan's story uses the real song.** When the artist has uploaded it, the hook is found automatically and lands on the drop.
5. **The fan sends the clips to the artist, with consent.** Their handle is used for credit, they get +150 XP, and they can withdraw at any time (the clips are deleted from the server). Under 18: nothing can be sent.
6. **The Artist Studio** (`/artist.html`, linked bottom-right of the fan app). Five tabs:
   - **Fan clips:** grouped by set and song. Clips are ranked by Claude (vision: energy, sing-along, front row, drop, faces, privacy flags) or on the device. Approve, feature or reject. Videos are matched to the catalogue by sound.
   - **Auto-cuts:** best moment, sing-along, front row, the drop, multi-angle (videos of the same moment lined up by their sound on one timeline, with the official audio synced to them) and the challenge cut.
     - **Variants:** A hook-first, B build-up, C lyric.
     - **Formats:** Story, POV, Louder, Before/after, Stage + crowd split, karaoke Lyrics.
     - **Lengths:** 15, 30 or 60 s.
     - **Optional face blur for bystanders:** uses the browser's FaceDetector where available.
   - **Post:** Claude writes 2 TikTok and 2 Instagram captions in the artist's voice (on-device copy when Claude is off). Fans are credited, or invited as Instagram collaborators. The cut renders to a 1080×1920 MP4.
   - **Catalogue:** official masters, analysed for tempo and hook. Timed lyrics (LRC). Release info, so an unreleased song gets an "OUT FRIDAY · PRE-SAVE" end card (teasers).
   - **Challenges:** "film the chorus tonight", with a prize. It shows in every fan's Story pane, entries are tagged, and there's a leaderboard.
   - **Results:** views, likes, shares, sound uses and streams lift per post, plus "what works" (best cut, opening, length), which can be applied to new cuts.
7. **Every reel carries proof** that it's real: a "VERIFIED FAN · BEACH, PLEASE! 2026" badge, a sound pill, credits on the end card, and the festival's official logo.

## Real vs simulated (say this in the demo)

| | Status |
|---|---|
| Set and song tagging, hook and tempo, sound matching, multi-angle alignment, rendering, MP4 export | **Real**, running in the browser |
| Clip store, consent, withdraw, catalogue, challenges, leaderboards | **Real**, on the local server (`data/`, git-ignored) |
| Claude ranking and copy | **Real** once the server has credentials (`ant auth login` or `ANTHROPIC_API_KEY`). Without them: on-device fallback, labelled |
| Posting to TikTok / Instagram | **Not sent.** Needs TikTok's Content Posting API (an audited app and the artist's OAuth token) and Instagram's Graph API (a Business/Creator account and a public HTTPS URL). Posts are recorded and the MP4 is downloadable |
| Views, likes, streams lift | **Simulated**, and labelled "simulated" everywhere, until the platforms are connected |
| Demo clips and the demo track | Made from the festivals' official photos and BANDA's own beat, marked **DEMO** |
| Under 18 protection | Enforced in the app. A production server would also check the wristband's age |

Sound matching on the demo track is exact in relative time (two test clips 3 s apart matched 3.0 s apart). The demo beat repeats every 4 bars, so it can't tell repeats apart in absolute time; real songs vary far more.

## What we need from Global Records
Rights to use the masters and lyrics in fan and artist content, one or two real tracks for the demo, and the artists' TikTok/Instagram connections.

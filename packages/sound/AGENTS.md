# The table's sound (`@ltw/sound`)

Synthesized, never a recording (Stage 510): `audio.ts` plays one impact per bounce a throw reports
(time, loudness from speed, pan from position), the chime, and owns the one `AudioContext`, created
or resumed on the first press (`unlockAudio`, `listenForUnlock`) with the switch's events
(`soundOut`, `onSoundChange`). Used by `apps/web` and `apps/table`; no React, no network.

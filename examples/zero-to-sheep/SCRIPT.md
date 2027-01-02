# Zero to sheeeeep: the script

This portrait film lasts about 31 seconds. Each caption is a sentence the creator says to the AI helper. The picture shows what Naiveit does with it. The music is made by `audio/bgm.js`.

## The prompts

1. Make a sleeepy sheep.
2. Now a ton of them.
3. Give them an earth.
4. Grow the grass.
5. Sun up.
6. Noon.
7. Moon.
8. Count them.

## Shot list

Times are film seconds from the start. `src/timeline.js` gives the same moments before the speed-up, so 16.0 seconds there is 10.7 seconds here. The beat names match `window.naiveitStory.beats`. A caption stays on screen until the next caption replaces it.

| Time | Beat | Caption | Label | Picture | Made with |
| --- | --- | --- | --- | --- | --- |
| 0.0 to 1.0 | nothing | Make a sleeepy sheep. | | The paper is blank. The caption types itself. A gold dot lands in the middle. | |
| 1.0 to 2.3 | bones | | bones | Fifteen joints appear one by one, joined by thin rods. The camera starts a slow turn around them. | `skeleton()` binds Pip's named parts and `workshop()` draws them. |
| 2.3 to 3.5 | blocks | | blocks | A clay-coloured blank covers each joint. | The blockout stage of `workshop()` |
| 3.5 to 4.9 | carve | | carve | Each blank turns to wire and then to carved wood. | The carve stage of `workshop()` |
| 4.9 to 6.2 | paint | | paint | Paint covers the wood one part after another. | The paint stage of `workshop()` |
| 6.2 to 7.6 | dress | | dress | The pom, both ears and the tail fly in and land. | The dress stage of `workshop()` |
| 7.6 to 10.7 | alive | | alive | Pip breathes, flicks both ears and jumps once. A glint marks the finished sheep. | `workshop()` hands Pip to the pose function. |
| 10.7 to 14.7 | flock | Now a ton of them. | A counter that ends at × 67 | Sheep drop in around Pip and the count doubles until it reaches 67. The camera pulls back. | Copies of the lighter flock model |
| 14.7 to 17.3 | earth | Give them an earth. | | A whole green ball rises beneath the flock. The sheep drop and bounce into place from the centre out. | Round earth from `turf()` and surface placement with `place()` |
| 17.3 to 20.0 | grass | Grow the grass. | | Blades and flowers rise out of the turf and the wind starts. A windmill and four poplars stand up. The camera comes down to the hilltop. | The blades of `meadow()` |
| 20.0 to 22.7 | sun | Sun up. | | The paper sky takes the colours of morning. The sun rises on the left and the shadows are long. | The day module in this example |
| 22.7 to 26.0 | noon | Noon. | | The sun is overhead. A gust crosses the grass and the flock jumps in a wave. Pip jumps highest. | `hop()` from the meadow example |
| 26.0 to 29.3 | moon | Moon. | | The sun sets in orange. The sky turns dark blue, the stars come out and the moon rises. The sheep lie down one by one. | The day module in this example |
| 29.3 to 30.7 | night | Count them. | The counter reads zzz | The counter changes to zzz and the Naiveit wordmark appears. | |

## Narration

The narration is optional. Read one line per beat.

| Beat | Line |
| --- | --- |
| nothing | Start with nothing. Ask for one sheep. |
| bones | Naiveit sets the bones first. |
| blocks | Then it adds wooden blocks. |
| carve | It carves them. |
| paint | It paints them. |
| dress | It puts on the pom, the ears and the tail. |
| alive | The sheep wakes up. |
| flock | Ask for a ton. Now there are 67. |
| earth | They have nowhere to stand, so ask for an earth. |
| grass | Ask for grass. |
| sun | Ask for a morning. |
| noon | At noon the wind comes and they all jump. |
| moon | Ask for a moon. They lie down. |
| night | Count them. |

## Music

The music is 90 beats per minute in C major. At the film's speed one beat is one second of story time. In the workshop each note follows a stage change. From the flock onwards every cut lands on a beat. A kalimba plays the tune, a soft bass marks the bars and a woodblock marks the build.

| Beat | What you hear |
| --- | --- |
| nothing | One quiet bell when the dot lands. |
| bones | A fast run of short notes, one for each joint. |
| blocks, carve, paint, dress | A woodblock and one kalimba note at each stage. The four notes climb from C to the C above. |
| alive | Three notes as Pip wakes, a bell at the top of his jump and a thump when he lands. |
| flock | One note for each doubling. The seven notes climb a scale and a thump follows each landing. |
| earth | A low rumble grows while the earth rises and ends in one deep thump. A patter of woodblocks follows as the sheep land. |
| grass | Eight notes climb as the blades grow. Five woodblocks mark the windmill and the poplars. |
| sun | The tune starts quietly, one note per beat. |
| noon | The tune plays at full strength, two notes per beat. Its highest note is at the top of Pip's jump. |
| moon | The tune slows to a lullaby and four quiet bells mark the stars. |
| night | One rolled chord, then silence. |

## Camera note

From 5.4 to 7.3 seconds the camera eases back from 2.7 to 3.75 metres and returns. It is widest at 6.2 seconds so the ears and pom enter the shot together.

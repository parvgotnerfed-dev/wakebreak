# Wakebreak

[Play in a browser](https://parvgotnerfed-dev.github.io/wakebreak/)

One-on-one speedboat duels on a coastal course. Sink the other boat or hold more hull strength at the 150-second mark. Pick a boat in Garage. Drag across the boat to inspect the model.

| Action | Desktop | Touch |
| --- | --- | --- |
| Throttle, brake, reverse | W / S or up / down | Push the stick toward the desired course |
| Steer | A / D or left / right | Drag the stick |
| Tracking cannon | Hold Space | Hold Fire |
| Launch a bomb | Q | Bomb |
| Drop an armed mine | E | Mine |
| Boost | Shift | Boost |
| Match menu | Escape | Pause icon |

The camera follows the line between the boats. The green chevron marks your bow and the green dot on the radar marks your position. The cannon tracks out to 115 metres. Let it cool between bursts. The dashed circle predicts your bomb's landing point. Change speed or turn out of the red impact ring before it closes. Mines arm after a short delay and only damage the opposing boat.

Phones play in landscape. Use the fullscreen prompt when supported by your browser. If orientation lock is unavailable, turn the phone sideways. WebGL2 enables reflections and full scene lighting. A lighter software renderer keeps the game playable where WebGL2 is unavailable.

## Friend rooms

The host selects day or night, creates a room and shares a six-character code or an invitation link. The guest chooses their boat and joins. The host starts the duel. Both players can vote to rematch in the same room. The menu pauses solo matches. Online matches keep running while the menu is open.

The site is static. The game uses PeerJS Cloud for room discovery, a direct WebRTC data channel for gameplay, and BroadcastChannel for two tabs on one device. Both peers must keep the game open. Some mobile carriers, firewalls and restrictive networks may prevent direct connections. No relay server or persistent player database is included.

## Development

Serve the root over HTTP, for example with `python3 -m http.server 8000`. No build step is needed. The host simulates motion and collisions at 90 Hz. A guest predicts its own movement and reconciles it against authoritative snapshots.

## Credits

- [Menu photograph](https://commons.wikimedia.org/wiki/File:SBT_22_on_SOC-R_boats.jpg) by U.S. Navy Mass Communication Specialist Seaman Robyn B. Gerstenslager, 2007. Public domain. Compressed for web and colour toned in CSS.
- [Fransmanshoek Hill](https://polyhaven.com/a/fransmanshoek_hill) panorama from Poly Haven, CC0. Converted to WebP.
- Barlow and Barlow Condensed by the Barlow Project Authors, SIL OFL 1.1. See [font license](assets/OFL.txt).
- Three.js r160 and PeerJS 1.5.5. See [third-party licenses](assets/LICENSES.txt).
- Original engine, water and explosion sound effects generated with Sound, with additional effects and dynamic mixing in Web Audio.

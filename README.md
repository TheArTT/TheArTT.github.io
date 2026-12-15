# Hoptown

A fast-movement multiplayer arena shooter that runs in the browser, built with Three.js. Play it at **https://fast-na-ana.github.io/hoptown/**

![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![WebRTC](https://img.shields.io/badge/WebRTC-P2P-333333?style=flat-square&logo=webrtc&logoColor=white)
![No server](https://img.shields.io/badge/backend-none-2ea043?style=flat-square)

- **Movement:** bunny hopping, air strafing, double jump, slides, jump pads
- **Fall damage** applies on every map. Drops up to 5 m are safe. Each additional meter costs about 10 HP. A late double jump or Blink can break a fall, and jump pads cushion landings.
- **Weapons:** VX-9 rifle (auto, red-dot sight, spray pattern), LR-7 Longbolt sniper (bolt-action, scoped; a scoped headshot kills), K-12 sidearm and the Arc Knife (one hit kills). Includes bullet holes, headshots, and animated reloads, bolt cycling and slashes
- **Utility:** frag grenades (with knockback) and a blink disc you throw and then teleport to
- **Maps** (original layouts, built from classic arena-design principles):
  - **Maple Court:** two houses facing each other across a cul-de-sac, with staggered trucks, side yards and backyards for flanking, and trampolines up to the roofs.
  - **Sunstone:** a desert market town with three lanes (a long road, a mid street with an arch choke, and a covered bazaar) crossing at a central plaza, plus rooftops and walled team bases.
  - **Saltworks:** a 5v5 plant & defuse map in a coastal salt works, with two sites (a boiling-house yard and a sunken boat slip) linked by a terraced mid courtyard.
  - **Drill Hall:** a compact, mirrored indoor warehouse for 1v1 and 2v2. Plywood and drywall can be shot through; concrete and steel stop bullets.
  - **Glasshouse:** a botanical arena with nursery sheds, lily ponds, service yards, and a raised conservatory deck accessible by stairs and jump pads.
  - **Switchyard:** a freight yard with staggered railcars, an elevated crossing reached by stairs or jump pads, and two loading sites for Plant & Defuse.
- **Modes:**
  - **Free For All:** first to 20 kills.
  - **Team Deathmatch:** first team to 40 kills.
  - **Capture the Flag:** 3 captures wins. Dropped flags return after 15 seconds, and you can't blink while carrying the flag.
  - **Plant & Defuse:** attackers carry a charge to one of two sites and defenders stop or defuse it. One life per round, money and a buy menu between rounds, and sides swap at half time.
- **HUD:** round timer, respawns, score, kill streaks, kill feed and scoreboard, plus a **minimap**:
  - Teammates are always shown.
  - Enemies appear only while you can see them.
  - Teammates' death spots are marked.
  - Press **M** for the full-screen map.
- **Bots:** 0–9 bots at Easy, Medium, Hard or Legendary. They pathfind, strafe, jump, throw grenades and knife you up close (see [Bot AI](#bot-ai))
- **Multiplayer:** Choose Public Relay or connect to a self-hosted Private Relay. Create a room and share the link (see [How multiplayer works](#how-multiplayer-works))
- **Characters:** preview and choose Hopper, Rivet, Glitch, or Moss before spawning. The choice changes your appearance and carries over to your next match.

## How multiplayer works

The game is a static site. Public Relay is the default. Players connect through WebRTC and public relays.

```mermaid
flowchart LR
    A[Player A] <-- WebRTC data channel --> B[Player B]
    A <-. relay fallback: MQTT over WSS .-> R[(Public MQTT brokers)] <-. relay .-> C[Player C]
    A -. signalling .-> S[Nostr · MQTT · BitTorrent trackers]
    B -. signalling .-> S
```

- **Redundant signalling.** Peers find each other through several independent public signalling networks at once (Nostr relays, MQTT brokers, BitTorrent trackers) using [Trystero](https://github.com/dmotz/trystero). Whichever introduces two players first wins, and links fail over between networks.
- **Relay fallback.** On restrictive networks the direct WebRTC connection can fail (UDP blocked, client isolation, no NAT hairpinning). Every player also joins a room topic on public MQTT brokers over secure WebSockets, and any peer without a working direct link has its traffic relayed through them. Latency is slightly higher, but the match still connects.
- **One identity per peer.** Each player has an app-level id, learnt in a small handshake on every link, so the game sees one peer however many links it has to them.
- **Host-authoritative state.** One player's browser is the host. It owns the match and round state, the bots, and everyone's money and inventory; the others mirror it.
- **Host election without synchronised clocks.** The player who has been hosting longest wins (ties go to the lower id). Hosts broadcast their hosting *age* rather than a timestamp, so clocks on different machines never need to agree. A newcomer never takes over an existing room, and two rooms that formed separately merge automatically once their players can see each other.
- **Host migration.** If the host leaves or goes silent, the lowest remaining id takes over, rebuilds the bots and re-syncs everyone. The match keeps going.

### Private Relay

Select **Online room → Private Relay**, enter the server IP or domain and port, then create or join a room. **Copy invite link** shares the address and room code. Each player connects directly to the Python relay via WebSocket. A player’s browser hosts the game and another player takes over if the host leaves. Anyone with access to the relay and the room code can join.

On the VPS, install Python 3.10+ and run these commands from the repository directory. Replace the certificate paths with your own.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python room_server.py --host 0.0.0.0 --port 8765 \
  --origin https://theartt.github.io \
  --cert /path/to/fullchain.pem --key /path/to/privkey.pem
```

Allow inbound TCP on port 8765. Open `https://play.example.com:8765/healthz` with your own hostname or IP to check connectivity and browser trust. The GitHub Pages game automatically uses WSS for bare addresses.

- For a domain, enter `play.example.com:8765` and use a trusted certificate covering that domain.
- For an IP, enter `203.0.113.10:8765` with your actual IP. The trusted certificate must include that IP as an IP subject alternative name. To use both addresses on one listener, the certificate must cover both.
- With a TLS reverse proxy, forward WebSocket upgrades and the query string to the relay on `127.0.0.1:8765`. Omit the certificate flags on the Python process and enter the public proxy URL, such as `wss://play.example.com/rooms`.

#### Free certificates from Let's Encrypt

Run Certbot on the VPS that controls the address. With `--standalone`, allow inbound TCP port 80 and leave it available for Certbot to validate the address and renew the certificate. For a domain, point its DNS to your VPS first.

For the public IP `188.213.198.193`, use [Certbot 5.3 or later](https://github.com/certbot/certbot/blob/main/certbot/CHANGELOG.md). Let's Encrypt IP certificates last about six days.

```sh
sudo certbot certonly --standalone --preferred-profile shortlived \
  --ip-address 188.213.198.193 --cert-name hoptown-ip
```

For a domain, use the following command and replace the example hostname.

```sh
sudo certbot certonly --standalone -d play.example.com --cert-name hoptown-domain
```

Pass Certbot's live PEM paths to Python. This example uses the IP certificate. For a domain, use `hoptown-domain` in both paths and enter the domain in the game.

```sh
.venv/bin/python room_server.py --host 0.0.0.0 --port 8765 \
  --origin https://theartt.github.io \
  --cert /etc/letsencrypt/live/hoptown-ip/fullchain.pem \
  --key /etc/letsencrypt/live/hoptown-ip/privkey.pem
```

Give the relay service account read access to these files and traversal access to their parent directories. Keep the private key restricted to the service account and administrators. Enable your Certbot installation's automatic renewal and check it with `sudo certbot renew --dry-run`. The relay checks the live files every minute and uses renewed certificates for new connections while current matches continue.

For local HTTP testing, run `.venv/bin/python room_server.py --host 127.0.0.1` and use `ws://127.0.0.1:8765`. For controlled TLS testing, `--temporary-cert HOSTNAME_OR_IP` uses OpenSSL to generate a seven-day certificate. Each client needs to trust the printed CA file. Restarting generates a new CA. Remove temporary trust after testing.

## Bot AI

Bots navigate with **A\*** over a waypoint graph for each map, then acquire targets, strafe, jump, throw grenades and switch to the knife up close. Each difficulty is a set of tuned parameters rather than a different code path:

| | Reaction time | Aim error | View range | Headshot bias | Grenade use |
|---|---|---|---|---|---|
| **Easy** | slow | high | narrow | rare | rare |
| **Legendary** | fast | low | wide | frequent | frequent |

Medium and Hard sit in between. Other parameters cover turn speed, spray control, burst length and how quickly a bot forgets a target it lost sight of.

## Controls
| Key | Action |
|---|---|
| WASD | Move |
| Space | Jump. Press again in the air to double jump. Hold it to bunny hop |
| Shift / C | Crouch. Slides if you're running |
| LMB / RMB | Fire / aim down sights |
| 1, 2, 3, 4, wheel | Rifle / sniper / pistol / knife |
| V | Quick knife |
| H | Show or hide the in-game help |
| R | Reload |
| G | Grenade |
| Q (or E) | Throw the blink disc. Press again to teleport to it |
| Tab | Scoreboard |

## Development
```
npm install
npm run build   # bundles src/ -> dist/game.js
npm run serve   # http://localhost:8123
```
Add `?local=1` to the URL to test multiplayer between tabs of the same browser without WebRTC. It swaps the network layer for a `BroadcastChannel` transport behind the same interface.

### Tests

`test/` has 51 headless-browser scripts (Puppeteer). They open several game clients in one browser over the local transport and check real behaviour: joining, mode rules, rounds and the plant economy, host migration (close the host and check the match continues), map integrity, combat, movement and frame-time performance. Start the dev server, then run any script:

```
npm run serve &
node test/migrate.mjs
```

The scripts expect Chrome at `/usr/bin/google-chrome`.

Fonts: Archivo and Space Mono (SIL Open Font License), self-hosted in `fonts/`.

## Rooms
- **Host tools:** pause with Esc and the player list appears. The host can send a player to the **AFK box**, a sealed glass room above the map where nobody can shoot or be shot, or **kick** them.
- **AFK:** in an online room, a player who sends no input for 60 seconds is moved to the AFK box automatically. Press **Enter** to rejoin.

## Performance
- **Settings → Graphics quality:** Low turns shadows off and lowers resolution. Medium is the default. High sharpens shadows and resolution.
- **Settings → Show FPS:** shows frame rate and the worst frame time.

## Credits

Built by Abdullah Saeed with AI assistance from Anthropic’s Claude and Claude Code and OpenAI’s ChatGPT and Codex.

- **Anthropic Claude and Claude Code** helped with pair programming. Commits written with Claude carry a `Co-Authored-By: Claude` trailer. [Claude](https://claude.ai)
- **OpenAI ChatGPT and Codex** were used to help develop and improve HopTown. Codex also helped review and update this README.

Abdullah developed the online robustness features, including seniority-based host election, multi-network signalling, and the MQTT relay fallback.

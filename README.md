# Hoptown

A fast-movement multiplayer arena shooter that runs in the browser, built with Three.js. Play it at **https://theartt.github.io/** or [deploy your own server](#one-command-server-install).

![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![WebRTC](https://img.shields.io/badge/WebRTC-P2P-333333?style=flat-square&logo=webrtc&logoColor=white)
![No server](https://img.shields.io/badge/backend-none-2ea043?style=flat-square)

- **Movement:** air strafing, slides, jump pads, and parachuting. The Jump setting lets the host choose multi-jump with bunny hopping or ground jumps with a 0.35-second cooldown after landing.
- **Fall damage** applies on every map. Drops up to 5 m are safe. Each additional meter costs about 10 HP. A late double jump or Blink can break a fall, and jump pads cushion landings.
- **Weapons** include six primaries, three sidearms and the Arc Knife. The loadout shows close-range torso damage and full reload time. The Breacher-8 lists damage per pellet and loads one shell at a time.
- **Hit zones** scale direct damage to 100% for the torso, 85% for legs, 75% for arms, 65% for hands and 60% for feet. Any gun headshot kills in one hit, even through armour. This includes single pellets and direct rocket hits. Splash damage cannot headshot. Spawn protection and friendly-fire rules still apply.
- **Utility:** frag grenades (with knockback) and a Blink disc you throw and then teleport to. The Blink setting lets the host disable the disc and its recharge crystals.
- **Maps** (original layouts, built from classic arena-design principles):
  - **Maple Court:** two houses facing each other across a cul-de-sac, with staggered trucks, side yards and backyards for flanking, and trampolines up to the roofs.
  - **Sunstone:** a desert market town with three lanes (a long road, a mid street with an arch choke, and a covered bazaar) crossing at a central plaza, plus rooftops and walled team bases.
  - **Saltworks:** a 5v5 plant & defuse map in a coastal salt works, with two sites (a boiling-house yard and a sunken boat slip) linked by a terraced mid courtyard.
  - **Drill Hall:** a compact, mirrored indoor warehouse for 1v1 and 2v2. Plywood and drywall can be shot through; concrete and steel stop bullets.
  - **Glasshouse:** a botanical arena with nursery sheds, lily ponds, service yards, and a raised conservatory deck accessible by stairs and jump pads.
  - **Switchyard:** a freight yard with staggered railcars, an elevated crossing reached by stairs or jump pads, and two loading sites for Plant & Defuse.
  - **Jungle Falls** is an extra large 168 × 148 m island map. Climb to the waterfall lookout, cross the rope bridge to the sun temple, or follow the beach to the fishing docks. Health and blink pickups line the trails. All four modes are supported.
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
- **Multiplayer:** Choose Public Relay or connect to a self-hosted Private Relay. Create a room and share the link. See [How multiplayer works](#how-multiplayer-works) and the [Private Relay setup guide](#private-relay).
- **Characters:** preview and choose Hopper, Rivet, Glitch, or Moss before spawning. The choice changes your appearance and carries over to your next match.

## One-command server install

Run this on a dedicated Ubuntu 22.04+ or Debian 12+ VPS with systemd, Snap support and a stable public IPv4 address. Allow inbound **TCP 80 and 443** in your provider firewall. Both ports must be free on first install. The installer opens them in UFW if active. Port 8765 stays on loopback.

The command runs [the installer](install.sh) from this repository's main branch as root. The `--agree-tos` flag accepts the [Let's Encrypt Subscriber Agreement](https://letsencrypt.org/repository/). Omit `sudo` if logged in as root.

```bash
curl -fsSL https://raw.githubusercontent.com/TheArTT/TheArTT.github.io/main/install.sh | sudo bash -s -- --agree-tos
```

If curl or CA certificates are missing, use this single command instead.

```bash
sudo bash -ec 'set -o pipefail; apt-get update && apt-get install -y curl ca-certificates && curl -fsSL https://raw.githubusercontent.com/TheArTT/TheArTT.github.io/main/install.sh | bash -s -- --agree-tos'
```

The installer looks up your IPv4 address through ipify with AWS as a fallback. To skip detection, append `--host play.example.com` or `--host YOUR_PUBLIC_IP` to the installer arguments. For a domain, point its A record at your server first and remove any conflicting AAAA record.

Open the printed HTTPS link and choose **Multiplayer → Host a Game**. Private Relay is already selected. Pick a map, open Game Setup, and create the room. Press **Esc → Copy Invite Link** to invite friends. Anyone with the room code can join.

### Operations and troubleshooting

- Rerun the same command to update from main. The installer remembers your address, reuses valid certificates and rolls back failed activation. Updates restart the relay and disconnect active rooms.
- Nginx serves the prebuilt game and forwards `/rooms` to the systemd relay. Certbot renews certificates automatically and reloads Nginx. Keep port 80 reachable for renewal.
- The installer checks HTTPS and exchanges a message between two local clients. Visit `https://YOUR_PUBLIC_IP/healthz` from another network to check external access. If issuance fails, verify port 80, DNS and the detected address before retrying.
- APT installs Python, pip and venv. The relay uses the bundled [websockets 16.0 portable wheel](https://pypi.org/project/websockets/16.0/) with its SHA-256 verified before use. If pip fails twice, the installer extracts this pure-Python package into a clean virtual environment. No PyPI connection or Node.js installation is needed on the VPS. GitHub, APT, the Snap Store and Let's Encrypt must be reachable.

```bash
sudo systemctl status hoptown nginx snap.certbot.renew.timer
sudo journalctl -u hoptown -f
sudo systemctl restart hoptown
sudo /snap/bin/certbot renew --dry-run
```

For a standalone relay with an existing game website, follow [Private Relay](#private-relay) below.

## How multiplayer works

The game is a static site. Public Relay is the default on GitHub Pages. Players connect through WebRTC and public relays.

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

Use **Public Relay** in the game to play without setting up a server. With **Private Relay**, every player connects to your Python relay by IP address or domain. A player's browser hosts the match and another player takes over if the host leaves. Anyone who can reach the relay and knows the room code can join.

#### 1. Install the relay on your server

Run the following commands from the Hoptown repository on your VPS. The virtual environment option requires Python 3.10+ with venv support.

```sh
git pull
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

On Debian or Ubuntu, you can install the relay's only Python dependency through APT instead. Check the version available for your distribution before installing. The relay requires `websockets` 14 through 16.

```sh
sudo apt update
apt-cache policy python3-websockets
sudo apt install python3 python3-websockets
python3 -c 'from websockets.asyncio.server import serve; import websockets; print(websockets.__version__)'
```

With the APT install, use `python3` wherever the relay commands below use `.venv/bin/python`. If your distribution packages an older version or the import fails, use the virtual environment commands above.

Open inbound TCP port **8765** in your server firewall and cloud firewall, if present. If the server is behind a router, forward port 8765 to it. `0.0.0.0` is the listen address. Players enter the server's reachable IP or domain.

#### 2. Get a trusted TLS certificate

GitHub Pages uses HTTPS, so players need a secure WebSocket (`wss://`) with a trusted certificate for the exact IP or domain they enter. Use an existing certificate or get one free from Let's Encrypt. For Certbot's standalone mode, allow inbound TCP port **80** and make sure no other service is listening on it during issuance and renewal.

On Debian or Ubuntu, install Certbot via Snap. If Snap is already installed, start with the `snap install` command.

```sh
sudo apt update
sudo apt install snapd
sudo snap install --classic certbot
/snap/bin/certbot --version
```

Use `/snap/bin/certbot` to select the Snap version when an older system package is also installed.

For a **domain**, point its DNS to your server and replace `play.example.com` with that domain.

```sh
sudo /snap/bin/certbot certonly --standalone -d play.example.com --cert-name hoptown-domain
```

For a **public IP address**, replace `YOUR_PUBLIC_IP` with the server's actual IP. Use [Certbot 5.3 or later](https://github.com/certbot/certbot/blob/main/certbot/CHANGELOG.md). If Certbot reports `unrecognized arguments: --ip-address`, check `/snap/bin/certbot --version` and update it with `sudo snap refresh certbot`.

```sh
sudo /snap/bin/certbot certonly --standalone --preferred-profile shortlived \
  --ip-address YOUR_PUBLIC_IP --cert-name hoptown-ip
```

Let's Encrypt IP certificates last about six days. Enable Certbot's automatic renewal and test it with `sudo /snap/bin/certbot renew --dry-run` using the same Certbot installation.

#### 3. Start the server and join a room

Set `CERT_NAME` to the name used with Certbot. For an existing certificate, use the paths to its full chain and private key.

```sh
CERT_NAME=hoptown-domain
.venv/bin/python room_server.py --host 0.0.0.0 --port 8765 \
  --origin https://theartt.github.io \
  --cert "/etc/letsencrypt/live/$CERT_NAME/fullchain.pem" \
  --key "/etc/letsencrypt/live/$CERT_NAME/privkey.pem"
```

Give the relay service account read access to both PEM files and traversal access to their parent directories. Keep the private key restricted to the service account and administrators. The relay checks the live files every minute and uses renewed certificates for new connections while current matches continue. If you host the game on a different website, set `--origin` to that site's origin, including its scheme and any non-default port.

1. From a player's browser, open `https://play.example.com:8765/healthz` with the actual address. It should show **Hoptown room relay is reachable.**
2. In [Hoptown](https://theartt.github.io/), select **Online room → Private Relay**, enter `wss://play.example.com:8765` or `wss://YOUR_PUBLIC_IP:8765`, and click **Create Room**.
3. Press **Esc** and use **Copy Invite Link**. Friends open the link and click **Join Room**, or enter the same relay address and room code manually.

#### Troubleshooting

| Symptom | What to check |
| --- | --- |
| `invalid Connection header: keep-alive` | A request arrived without a WebSocket upgrade. Use `/healthz` for a normal browser visit, and the in-game controls to connect over WebSocket. If you use a reverse proxy and the game still fails, check that it forwards WebSocket upgrades and the room query string. |
| `/healthz` times out or refuses the connection | Check that the relay is running, listening on the expected port, and reachable through your firewalls and port forwarding. On Linux, run `ss -ltn 'sport = :8765'` on the relay server to confirm the listener. |
| The browser reports a certificate error | Check expiry, the full certificate chain, and whether the certificate covers the IP or domain you entered. |
| `/healthz` works but the game can't connect | Check that the game uses `wss://` and that the site's origin exactly matches `--origin`. In Firefox, check the WebSocket request in **Developer Tools → Network → WS**. A successful upgrade returns **101 Switching Protocols**. |

#### Local testing and reverse proxies

For a relay on the same machine as the browser, serve the game with `npm run serve` and run the command below in a second terminal. Open `http://127.0.0.1:8123` and enter `ws://127.0.0.1:8765` under **Private Relay**. For controlled TLS testing, `--temporary-cert HOSTNAME_OR_IP` uses OpenSSL to generate a seven-day certificate. Each client needs to trust the printed CA file. Restarting generates a new CA. Remove temporary trust after testing.

```sh
.venv/bin/python room_server.py --host 127.0.0.1 --port 8765 \
  --origin http://127.0.0.1:8123
```

When a reverse proxy handles public TLS, run the Python relay on `127.0.0.1:8765` without `--cert` and `--key`. Set `--origin` to the game's public origin. Forward WebSocket upgrades and the query string to the relay, and enter the proxy's public URL, such as `wss://play.example.com/rooms`. Route `/healthz` to the relay as well if you want to check it through the proxy.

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
| R | Reload |
| G | Grenade |
| E | Hold to deploy the parachute while falling. Release to resume free fall |
| Q | Throw the blink disc. Press again to teleport to it |
| Tab | Scoreboard |
| N | Open the points shop |

In every mode, enemy kills award 250 points with a knife, 200 for a headshot, 150 with explosives, or 100 otherwise. These rewards also apply to kills against bots. A direct rocket headshot earns the headshot reward. In Plant, the planter earns points for enemies killed by the charge. Points and unused purchases carry through deaths and Plant rounds and reset for a new match. Plant uses a separate balance to buy gear.

Big Jump costs 500 points and boosts your next ground jump. You can hold one charge at a time. In open space it takes about half a second to rise 30 metres. A full drop is lethal unless you break your fall, for example by using the parachute.

Extra HP costs 750 points and immediately brings you to 250 HP. Damage uses up the bonus, and ordinary healing stops at 100 HP. Respawning also returns you to 100 HP.

Extra Blink costs 200 points per charge. You can store up to 10 and use them with your regular Blink key to throw a disc during cooldown. Unused charges carry through deaths and Plant rounds and reset when a new match starts.

Extra Frag costs 250 points per grenade. You can store up to 10 extra grenades and throw them with your regular grenade key after your normal stock runs out. Unused extra grenades carry through deaths and Plant rounds and reset when a new match starts.

Extra Speed costs 565 points and immediately boosts horizontal movement speed to 1.6× for 12 seconds. It ends on death and cannot stack. In Plant, you can buy it once the round goes live.

## Development
```
npm install
npm run build   # bundles src/ for the VPS installer
npm run serve   # builds and previews the Pages site at http://localhost:8123
```
Add `?local=1` to the URL to test multiplayer between tabs of the same browser without WebRTC. It swaps the network layer for a `BroadcastChannel` transport behind the same interface.

When replacing a playable character GLB, regenerate its compressed copy with `gzip -n -9c model.glb > model.glb.gz`. Update the revision in [character-models.js](src/character-models.js) to the first eight characters from `sha256sum model.glb.gz` so browsers fetch the new asset. Keep the original GLB for browsers without gzip decompression support.

### Publishing to GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** once. After the workflow is on `main`, every push to `main` builds and publishes the site. To rebuild and publish the current `main` on demand with the GitHub CLI, run:

```sh
gh workflow run publish.yml --ref main
```

`npm run build:site` produces `_site/` locally. The Pages workflow uploads that directory, which contains the HTML, minified CSS and JavaScript, and browser assets. Source modules, source maps, tests and relay files are excluded from the site. Visitors can still download the browser bundle and assets, and the source is available through the public repository.

### Tests

Run `bash test/deploy-python.sh` on Ubuntu or Debian with python3-venv to test installation and forced pip failure. Run `GAME_URL=https://YOUR_PUBLIC_IP/ node test/deploy.mjs` to create a test room on your server and join it from a second browser tab.

Run `node test/damage.mjs` to check hit zones, damage, shot timing and reloads for all nine guns without a browser.

Run `node test/production.mjs` against `npm run serve` to check the published browser protections. Stop that server before starting the test server on the same port.

The other browser tests use Puppeteer. They open several game clients in one browser over the local transport and check real behaviour: joining, mode rules, rounds and the plant economy, host migration (close the host and check the match continues), map integrity, combat, movement and frame-time performance. Use the loopback test server for browser automation. It builds in memory with the test controls enabled. The production bundle served by `npm run serve` excludes these controls.

```
npm run serve:test &
node test/migrate.mjs
```

The scripts expect Chrome at `/usr/bin/google-chrome`.

Fonts: Archivo and Space Mono (SIL Open Font License), self-hosted in `fonts/`.

## Rooms
- **Host tools:** pause with Esc and the player list appears. The host can send a player to the **AFK box**, a sealed glass room above the map where nobody can shoot or be shot, or **kick** them.
- **AFK:** in an online room, a player who sends no input for 60 seconds is moved to the AFK box automatically. Press **Enter** to rejoin.

## Performance
- **Settings → Graphics quality:** Low turns shadows off and lowers resolution. Medium is the default. High sharpens shadows and resolution.
- The in-game HUD shows frame rate and the worst frame time.

## Credits

Built by Abdullah Saeed with AI assistance from Anthropic’s Claude and Claude Code and OpenAI’s ChatGPT and Codex.

- **Anthropic Claude and Claude Code** helped with pair programming. Commits written with Claude carry a `Co-Authored-By: Claude` trailer. [Claude](https://claude.ai)
- **OpenAI ChatGPT and Codex** were used to help develop and improve HopTown. Codex also helped review and update this README.

Abdullah developed the online robustness features, including seniority-based host election, multi-network signalling, and the MQTT relay fallback.

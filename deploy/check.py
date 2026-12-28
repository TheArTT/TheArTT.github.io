"""Check the real TLS proxy locally, even on a VPS without NAT loopback."""
import asyncio
import json
import secrets
import sys
from websockets.asyncio.client import connect


async def check(host):
    url = f"wss://{host}/rooms?room={secrets.token_hex(6).upper()}"

    def client():
        return connect(url, host="127.0.0.1", origin=f"https://{host}",
                       proxy=None, open_timeout=10, close_timeout=2)

    async with client() as a, client() as b:
        first = json.loads(await a.recv())
        second = json.loads(await b.recv())
        assert first["op"] == second["op"] == "welcome"
        assert first["id"] in second["peers"]
        await a.send('{"t":"check","d":"ok"}')
        assert json.loads(await b.recv()) == {
            "op": "message", "from": first["id"], "t": "check", "d": "ok",
        }


asyncio.run(asyncio.wait_for(check(sys.argv[1]), 30))

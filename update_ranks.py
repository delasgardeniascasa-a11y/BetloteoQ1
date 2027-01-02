#!/usr/bin/env python3
"""
SoloQ Challenge - Script de Sincronización Automática con la API de Riot Games
=============================================================================
Este script toma la lista de los 10 participantes de LAS, consulta la API oficial
de Riot Games y actualiza automáticamente los rangos, divisiones, LP, victorias,
derrotas e iconos de cada jugador.

Uso:
    python update_ranks.py --api-key RGAPI-TU-CLAVE-AQUI
    python update_ranks.py --mock   (Modo de prueba sin necesidad de API key)
"""

import os
import sys
import json
import time
from datetime import datetime
import argparse
import urllib.request
import urllib.error
import urllib.parse
from pathlib import Path

BASE_DIR = Path(__file__).parent
PLAYERS_FILE = BASE_DIR / "players.json"
INDEX_FILE = BASE_DIR / "index.html"

# Mapeo de servidores y regiones de Riot
REGION_ROUTING = {
    "las": "la2.api.riotgames.com",
    "lan": "la1.api.riotgames.com",
    "br": "br1.api.riotgames.com",
    "na": "na1.api.riotgames.com",
    "euw": "euw1.api.riotgames.com"
}
ACCOUNT_ROUTING = {
    "las": "americas.api.riotgames.com",
    "lan": "americas.api.riotgames.com",
    "br": "americas.api.riotgames.com",
    "na": "americas.api.riotgames.com",
    "euw": "europe.api.riotgames.com"
}

_last_call = [0.0]

def fetch_json(url, api_key=None):
    """GET con límite de ritmo (la clave de desarrollo permite 100 llamadas / 2 min) y reintento en 429."""
    for attempt in range(4):
        if api_key:
            wait = 1.3 - (time.time() - _last_call[0])
            if wait > 0:
                time.sleep(wait)
            _last_call[0] = time.time()
        req = urllib.request.Request(url)
        if api_key:
            req.add_header("X-Riot-Token", api_key)
        req.add_header("User-Agent", "SoloQChallenge-SyncBot/1.0")
        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:
                time.sleep(int(e.headers.get("Retry-After", "10")) + 1)
                continue
            raise

def get_champion_name_map():
    """Descarga el diccionario de campeones de Data Dragon para convertir championId a Nombre"""
    try:
        try:
            version = fetch_json("https://ddragon.leagueoflegends.com/api/versions.json")[0]
        except Exception:
            version = "15.19.1"
        url = f"https://ddragon.leagueoflegends.com/cdn/{version}/data/es_ES/champion.json"
        data = fetch_json(url)
        champ_map = {}
        for champ_id_str, champ_info in data.get("data", {}).items():
            champ_map[int(champ_info["key"])] = champ_info["id"]
        return champ_map
    except Exception as e:
        print(f"[!] Aviso: No se pudo obtener Data Dragon de campeones ({e}).")
        return {}

RUN_ID = __import__("datetime").datetime.now(__import__("datetime").timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


HIST_KEYS = ("run", "tier", "division", "lp", "wins", "losses")

def migrate(player):
    """Quita datos de ejemplo (initial*, registros 'start') y fija la línea base con datos reales."""
    for k in ("initialTier", "initialDivision", "initialLp"):
        player.pop(k, None)
    hist = [h for h in player.get("history", []) if h.get("run") != "start" and h.get("wins") is not None]
    player["history"] = hist
    if not player.get("baseline") and hist:
        player["baseline"] = {k: hist[0][k] for k in HIST_KEYS}

def update_recent(player, puuid, api_key, host):
    """Lee las últimas partidas SoloQ (solo pide el detalle de las que no conocemos) y calcula la racha real."""
    ids_url = f"https://{host}/lol/match/v5/matches/by-puuid/{puuid}/ids?queue=420&type=ranked&start=0&count=10"
    ids = fetch_json(ids_url, api_key)
    known = {r["id"]: r for r in player.get("recent", [])}
    out = []
    for mid in ids:
        if mid in known:
            out.append(known[mid])
            continue
        info = fetch_json(f"https://{host}/lol/match/v5/matches/{mid}", api_key).get("info", {})
        me = next((x for x in info.get("participants", []) if x.get("puuid") == puuid), None)
        if not me:
            continue
        remake = bool(me.get("gameEndedInEarlySurrender")) or info.get("gameDuration", 9999) < 300
        out.append({"id": mid, "win": bool(me.get("win")), "remake": remake,
                    "ts": info.get("gameEndTimestamp") or info.get("gameStartTimestamp") or 0})
    out = [r for r in out if not r.get("remake")]
    out.sort(key=lambda r: r.get("ts", 0), reverse=True)
    out = out[:10]
    player["recent"] = out
    streak = 0
    for r in out:
        if streak == 0:
            streak = 1 if r["win"] else -1
        elif (streak > 0) == r["win"]:
            streak += 1 if r["win"] else -1
        else:
            break
    player["streak"] = streak

def update_player_via_riot_api(player, api_key, champ_map):
    name = player["name"]
    tag = player["tag"]
    region = player.get("region", "las").lower()

    account_host = ACCOUNT_ROUTING.get(region, "americas.api.riotgames.com")
    platform_host = REGION_ROUTING.get(region, "la2.api.riotgames.com")

    migrate(player)
    print(f"[*] Consultando a Riot API: {name}#{tag} ({region.upper()})...")

    # 1. Obtener PUUID vía Account-V1
    encoded_name = urllib.parse.quote(name)
    encoded_tag = urllib.parse.quote(tag)
    account_url = f"https://{account_host}/riot/account/v1/accounts/by-riot-id/{encoded_name}/{encoded_tag}"
    account_data = fetch_json(account_url, api_key)
    puuid = account_data["puuid"]
    player["puuid"] = puuid

    time.sleep(0.1) # Evitar saturar el rate limit (20 req / 1 sec)

    # 2. Obtener Summoner ID e Icono vía Summoner-V4
    summoner_url = f"https://{platform_host}/lol/summoner/v4/summoners/by-puuid/{puuid}"
    summoner_data = fetch_json(summoner_url, api_key)
    player["profileIconId"] = summoner_data.get("profileIconId", 1)

    time.sleep(0.1)

    # 3. Obtener Liga y Rango en SoloQ vía League-V4
    league_url = f"https://{platform_host}/lol/league/v4/entries/by-puuid/{puuid}"
    league_entries = fetch_json(league_url, api_key)
    
    soloq_entry = None
    for entry in league_entries:
        if entry.get("queueType") == "RANKED_SOLO_5x5":
            soloq_entry = entry
            break

    if soloq_entry:
        player["tier"] = soloq_entry.get("tier", "UNRANKED")
        player["division"] = soloq_entry.get("rank", "I")
        player["lp"] = soloq_entry.get("leaguePoints", 0)
        player["wins"] = soloq_entry.get("wins", 0)
        player["losses"] = soloq_entry.get("losses", 0)
        # Historial para la grafica de Elo
        import datetime
        base = {"IRON":0,"BRONZE":400,"SILVER":800,"GOLD":1200,"PLATINUM":1600,"EMERALD":2000,"DIAMOND":2400,"MASTER":2800,"GRANDMASTER":2800,"CHALLENGER":2800}
        off = {"IV":0,"III":100,"II":200,"I":300}
        apex = player["tier"] in ("MASTER","GRANDMASTER","CHALLENGER")
        elo = base.get(player["tier"],0) + (0 if apex else off.get(player["division"],0)) + player["lp"]
        hist = player.setdefault("history", [])
        if not player.get("baseline"):
            player["baseline"] = {"run": RUN_ID, "tier": player["tier"], "division": player["division"], "lp": player["lp"], "wins": player["wins"], "losses": player["losses"]}
        player["lastSync"] = RUN_ID
        if not hist or hist[-1].get("elo") != elo or hist[-1].get("wins") != player["wins"] or hist[-1].get("losses") != player["losses"]:
            hist.append({"run": RUN_ID, "tier": player["tier"], "division": player["division"], "lp": player["lp"], "elo": elo, "wins": player["wins"], "losses": player["losses"]})
        print(f"    -> Rango: {player['tier']} {player['division']} ({player['lp']} LP) | {player['wins']}W / {player['losses']}L")
    else:
        print(f"    -> Sin partidas de SoloQ clasificatorias registradas esta temporada.")

    time.sleep(0.1)

    # 4. Obtener mejores 3 campeones
    try:
        mastery_url = f"https://{platform_host}/lol/champion-mastery/v4/champion-masteries/by-puuid/{puuid}/top?count=3"
        masteries = fetch_json(mastery_url, api_key)
        top_champs = []
        for m in masteries:
            c_id = m.get("championId")
            if c_id in champ_map:
                top_champs.append(champ_map[c_id])
        if top_champs:
            player["champions"] = top_champs
    except Exception as e:
        print(f"    -> Nota: No se pudieron leer maestrías: {e}")

    try:
        update_recent(player, puuid, api_key, account_host)
    except Exception as e:
        print(f"    -> Nota: no se pudieron leer las últimas partidas: {e}")

    return player

SEASON_FILE = BASE_DIR / "season.json"
SEASON_START = 1767830400   # 8-ene-2026: se conserva para los enfrentamientos
INICIO_RETO = 1791360780    # 7-oct-2026: rangos de rivales solo desde aquí
TEMPORADA_2027 = 1799290740 # 6-ene-2027 21:59 Lima: desde aquí se guardan los 10 jugadores de TODAS las partidas
MAX_RIVALES = 1500          # consultas de rango de rivales por corrida
MAX_NUEVAS = 1800           # tope de partidas nuevas por corrida (límite de la API)

def extras(x):
    r = x.get("perks", {}).get("styles", [])
    return [x.get("goldEarned", 0), x.get("totalDamageTaken", 0), x.get("damageDealtToObjectives", 0),
            x.get("challenges", {}).get("soloKills", 0), int(x.get("firstBloodKill", False)),
            x.get("doubleKills", 0), x.get("tripleKills", 0), x.get("quadraKills", 0),
            [x.get(f"item{i}", 0) for i in range(6)], x.get("summoner1Id", 0), x.get("summoner2Id", 0),
            r[0]["selections"][0]["perk"] if r else 0, r[1]["style"] if len(r) > 1 else 0,
            x.get("wardsPlaced", 0), x.get("wardsKilled", 0)]

def partidas_con_detalle(matches):
    """Partidas que la web deja abrir: récords, rachas y pentakills (mismos criterios que reto.js)."""
    filas = [(mid, pid, x) for mid, r in matches.items() for pid, x in r.items()
             if len(x) >= 13 and x[12] >= INICIO_RETO and x[10] >= 600]
    filas.sort(key=lambda f: f[2][12])
    ver = {mid for mid, _, x in filas if x[11] > 0}
    for valor in (lambda x: x[4], lambda x: x[5], lambda x: x[6], lambda x: x[7], lambda x: x[8], lambda x: x[9],
                  lambda x: x[10], lambda x: -x[10], lambda x: (x[4] + x[6]) / max(1, x[5])):
        ver |= {f[0] for f in sorted(filas, key=lambda f: -valor(f[2]))[:4]}
    # Salón de la vergüenza: (filtro, orden), igual que en reto.js
    kda = lambda x: (x[4] + x[6]) / max(1, x[5])
    for filtro, orden in (
            (lambda x: True, lambda x: (kda(x), -x[5])),
            (lambda x: x[1] != "UTILITY" and x[10] >= 1200, lambda x: x[8]),
            (lambda x: x[1] in ("TOP", "MIDDLE", "BOTTOM") and x[10] >= 1200, lambda x: x[7]),
            (lambda x: x[10] >= 1500, lambda x: (x[9], -x[10])),
            (lambda x: x[10] >= 1200, lambda x: (x[4] + x[6], -x[5])),
            (lambda x: not x[2], lambda x: x[10])):
        ver |= {f[0] for f in sorted((f for f in filas if filtro(f[2])), key=lambda f: orden(f[2]))[:4]}
    por_jugador = {}
    for mid, pid, x in filas:
        por_jugador.setdefault(pid, []).append((mid, x[2]))
    for l in por_jugador.values():
        n, peor = 0, (0, None)
        for i, (mid, gano) in enumerate(l):
            n = n + 1 if i and l[i - 1][1] == gano else 1
            if not gano and n > peor[0]:
                peor = (n, mid)
            if n >= 5 and (i + 1 == len(l) or l[i + 1][1] != gano):
                ver.add(mid)
        if peor[1]:
            ver.add(peor[1])
    return ver


def update_season(players, api_key):
    """Acumula las SoloQ de la temporada: campeón, rol, resultado y equipo de cada participante."""
    data = json.loads(SEASON_FILE.read_text(encoding="utf-8")) if SEASON_FILE.exists() else {}
    if data.get("start") != SEASON_START:
        data = {"start": SEASON_START, "matches": {}}
    matches = data["matches"]
    by_puuid = {p["puuid"]: str(p["id"]) for p in players if p.get("puuid")}
    host = ACCOUNT_ROUTING["las"]
    pending, complete, hechas = set(), True, 0
    try:
        for puuid in by_puuid:
            start = 0
            while True:
                ids = fetch_json(f"https://{host}/lol/match/v5/matches/by-puuid/{puuid}/ids?queue=420&startTime={SEASON_START}&start={start}&count=100", api_key)
                pid = by_puuid[puuid]
                pending.update(i for i in ids if i not in matches or (matches[i] and len(matches[i].get(pid, [])) < 15))
                if len(ids) < 100:
                    break
                start += 100
        for mid in sorted(pending, reverse=True)[:MAX_NUEVAS]:
            try:
                info = fetch_json(f"https://{host}/lol/match/v5/matches/{mid}", api_key)["info"]
            except urllib.error.HTTPError as e:
                if e.code in (401, 403, 429):
                    raise
                print(f"[!] Partida {mid} omitida por ahora (HTTP {e.code})")
                continue
            row = {}
            if info.get("gameDuration", 0) >= 300:
                for x in info["participants"]:
                    pid = by_puuid.get(x["puuid"])
                    if pid and not x.get("gameEndedInEarlySurrender"):
                        row[pid] = [x["championName"], x.get("teamPosition", ""), int(x["win"]), x["teamId"],
                                    x.get("kills", 0), x.get("deaths", 0), x.get("assists", 0),
                                    x.get("totalMinionsKilled", 0) + x.get("neutralMinionsKilled", 0),
                                    x.get("totalDamageDealtToChampions", 0), x.get("visionScore", 0),
                                    info["gameDuration"], x.get("pentaKills", 0),
                                    info["gameCreation"] // 1000, extras(x),
                                    [y["puuid"][:16] for y in info["participants"] if y["teamId"] != x["teamId"]]]
                        if info["gameCreation"] >= INICIO_RETO * 1000:
                            row[pid].append([None] * len(row[pid][14]))  # rango de cada rival en esta partida
                        for y in info["participants"]:
                            if info["gameCreation"] >= INICIO_RETO * 1000 and y["teamId"] != x["teamId"]:  # se consulta de nuevo en cada cruce
                                data.setdefault("cola", {})[y["puuid"][:16]] = y["puuid"]
            matches[mid] = row
            hechas += 1
    except Exception as e:
        complete = False
        print(f"[!] Historial de temporada incompleto, se sigue en la próxima corrida: {e}")
    data["pendientes"] = len(pending) - hechas
    print(f"[i] Temporada: {len(matches)} partidas guardadas, {data['pendientes']} pendientes")
    data["completo"] = complete and not data["pendientes"]
    # marcador completo (10 jugadores) de las partidas donde coinciden participantes
    duelos = data.setdefault("duelos", {})
    try:
        ver = partidas_con_detalle(matches)
        for mid in [m for m, r in matches.items() if (len(r) >= 2 or m in ver or any(x[12] >= TEMPORADA_2027 for x in r.values() if len(x) > 12)) and m not in duelos][:300]:
            info = fetch_json(f"https://{host}/lol/match/v5/matches/{mid}", api_key)["info"]
            duelos[mid] = {"t": info["gameCreation"], "s": info["gameDuration"], "p": [
                [x.get("riotIdGameName", "?"), x["championName"], x["teamId"], int(x["win"]), x["kills"], x["deaths"], x["assists"],
                 x["totalMinionsKilled"] + x["neutralMinionsKilled"], x["totalDamageDealtToChampions"], x["goldEarned"],
                 [x[f"item{i}"] for i in range(7)], by_puuid.get(x["puuid"], "")]
                for x in info["participants"]]}
    except Exception as e:
        print(f"[!] Detalle de enfrentamientos incompleto, sigue en la próxima corrida: {e}")
    print(f"[i] Enfrentamientos con detalle: {len(duelos)}")
    # rango de SoloQ de los rivales (el de hoy: Riot no guarda el que tenían al jugar)
    rivales, cola = data.setdefault("rivales", {}), data.setdefault("cola", {})
    ligas = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND"]
    # partidas anteriores a este cambio: se les fija el rango que ya tenían guardado
    filas = [x for r in matches.values() for x in r.values() if len(x) >= 15 and x[12] >= INICIO_RETO]
    for x in filas:
        if len(x) == 15:
            x.append([rivales.get(k) for k in x[14]])
    nuevos = set()
    try:
        for clave, puuid in list(cola.items())[:MAX_RIVALES]:
            entradas = fetch_json(f"https://la2.api.riotgames.com/lol/league/v4/entries/by-puuid/{puuid}", api_key)
            e = next((q for q in entradas if q["queueType"] == "RANKED_SOLO_5x5"), None)
            if not e:
                rivales[clave] = -1
            elif e["tier"] in ligas:
                rivales[clave] = ligas.index(e["tier"]) * 400 + {"IV": 0, "III": 100, "II": 200, "I": 300}[e["rank"]] + e["leaguePoints"]
            else:
                rivales[clave] = 2800 + e["leaguePoints"]
            nuevos.add(clave)
            del cola[clave]
    except Exception as e:
        print(f"[!] Rangos de rivales incompletos, sigue en la próxima corrida: {e}")
    # la foto solo se escribe en los huecos: un rango ya fijado no se vuelve a tocar
    for x in filas:
        x[15] = [rivales[k] if v is None and k in nuevos else v for k, v in zip(x[14], x[15])]
    print(f"[i] Rivales con rango: {len(rivales)}, por consultar: {len(cola)}")
    SEASON_FILE.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

def sync_with_html():
    """Actualiza la constante DEFAULT_PLAYERS en index.html con el contenido de players.json"""
    if not PLAYERS_FILE.exists() or not INDEX_FILE.exists():
        return
    with open(PLAYERS_FILE, "r", encoding="utf-8") as f:
        players_data = json.load(f)
    
    json_str = json.dumps(players_data, indent=6, ensure_ascii=False)

    with open(INDEX_FILE, "r", encoding="utf-8") as f:
        html_content = f.read()

    # Reemplazo de DEFAULT_PLAYERS = [...]
    start_marker = "const DEFAULT_PLAYERS = ["
    end_marker = "];"
    start_pos = html_content.find(start_marker)
    if start_pos != -1:
        end_pos = html_content.find(end_marker, start_pos)
        if end_pos != -1:
            new_block = f"const DEFAULT_PLAYERS = {json_str};"
            new_html = html_content[:start_pos] + new_block + html_content[end_pos + len(end_marker):]
            with open(INDEX_FILE, "w", encoding="utf-8") as f:
                f.write(new_html)
            print("[✓] index.html sincronizado con los nuevos datos.")

LIGAS = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND", "MASTER", "GRANDMASTER", "CHALLENGER"]
NOMBRE_LIGA = ["Hierro", "Bronce", "Plata", "Oro", "Platino", "Esmeralda", "Diamante", "Maestro", "Gran Maestro", "Retador"]
VERDE, ROJO, AMARILLO, MORADO = 0x35C788, 0xFF5D6C, 0xFFE100, 0xB57BFF

def emblema(tier):
    """Medalla de la liga; wsrv.nl le recorta el margen transparente para que se vea grande."""
    return ("https://wsrv.nl/?url=raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/"
            f"images/ranked-emblem/emblem-{tier.lower()}.png&trim=10&w=256")

def foto_campeon(nombre):
    nombre = "Fiddlesticks" if nombre == "FiddleSticks" else nombre
    return f"https://ddragon.leagueoflegends.com/cdn/img/champion/splash/{nombre}_0.jpg"

def noticias_discord(antes, players, matches, nuevas):
    """Las mismas noticias de la web (rangos, adelantamientos, pentakills y rachas) como tarjetas de Discord."""
    def elo(x):
        t = LIGAS.index(x[0])
        return 2800 + x[2] if t >= 7 else t * 400 + {"IV": 0, "III": 100, "II": 200, "I": 300}[x[1]] + x[2]
    def rango(x):
        i = LIGAS.index(x[0])
        return f"{NOMBRE_LIGA[i]} {x[2]} LP" if i >= 7 else f"{NOMBRE_LIGA[i]} {x[1]} · {x[2]} LP"
    def tarjeta(titulo, color, champ=None, tier=None, texto="", campos=()):
        e = {"title": titulo, "color": color, "description": texto,
             "fields": [{"name": n, "value": str(v), "inline": True} for n, v in campos]}
        if champ:
            e["image"] = {"url": foto_campeon(champ)}
        if tier in LIGAS:
            e["thumbnail"] = {"url": emblema(tier)}
        return e
    ahora = {p["id"]: (p["tier"], p["division"], p["lp"]) for p in players}
    nombre = {p["id"]: p["name"] for p in players}
    con_rango = [i for i in ahora if antes.get(i, ("",))[0] in LIGAS and ahora[i][0] in LIGAS]
    # partidas de cada jugador, de la más antigua a la más reciente (sin remakes)
    juegos = {i: sorted(((m, r[str(i)]) for m, r in matches.items()
                         if len(r.get(str(i), [])) >= 13 and r[str(i)][12] >= INICIO_RETO and r[str(i)][10] >= 600),
                        key=lambda f: f[1][12]) for i in ahora}

    def ultima(i, gano):
        """Última partida recién jugada con ese resultado."""
        return next((x for m, x in reversed(juegos[i]) if m in nuevas and bool(x[2]) == gano), None)

    def con(x):
        return f"Con **{x[0]}** · {x[4]}/{x[5]}/{x[6]}" if x else ""

    out = []
    for i in con_rango:
        a, b = antes[i], ahora[i]
        if a[:2] != b[:2]:
            sube = elo(b) > elo(a)
            x = ultima(i, sube)
            out.append(tarjeta(f"{'📈' if sube else '📉'} {nombre[i]} {'subió' if sube else 'bajó'} a {rango(b).split(' ·')[0]}",
                               VERDE if sube else ROJO, x and x[0], b[0], con(x), [("Antes", rango(a)), ("Ahora", rango(b))]))
    for i in con_rango:   # hitos: cada 100 LP en Maestro; se repiten tras más de 3 días por debajo
        h = [y for y in antes[i][3] if y[0] in LIGAS]
        marca = (elo(ahora[i]) - 2800) // 100 * 100
        if not h or marca < 100 or elo(antes[i]) >= 2800 + marca:
            continue
        j = max((k for k, y in enumerate(h) if elo(y) >= 2800 + marca), default=-1)
        bajada = h[j + 1][3] if 0 <= j < len(h) - 1 else None
        if j >= 0 and (not bajada or time.time() - datetime.fromisoformat(bajada.replace("Z", "+00:00")).timestamp() <= 3 * 86400):
            continue
        x = ultima(i, True)
        primero = j < 0 and all((elo(y) - 2800) < marca for j in con_rango for y in antes[j][3] if y[0] in LIGAS)
        accion = "es el primero del reto en llegar" if primero else "volvió" if j >= 0 else "llegó"
        out.append(tarjeta(f"{'👑' if primero else '⭐'} HITO: ¡{nombre[i]} {accion} a los {marca} LP en Maestro!", 0xFFC53D,
                           x and x[0], ahora[i][0], con(x), [("Rango", rango(ahora[i]))]))
    for i in con_rango:
        pasados = [j for j in con_rango if elo(antes[i]) < elo(antes[j]) and elo(ahora[i]) > elo(ahora[j])]
        if pasados:
            x = ultima(i, True)
            puesto = 1 + sum(elo(ahora[j]) > elo(ahora[i]) for j in con_rango)
            out.append(tarjeta(f"⚔️ {nombre[i]} pasó a {' y '.join(nombre[j] for j in pasados)}", AMARILLO,
                               x and x[0], ahora[i][0], con(x), [("Puesto", f"{puesto}.º"), ("Rango", rango(ahora[i]))]))
    reciente = time.time() - 12 * 3600   # evita avisar de golpe partidas viejas atrasadas
    for i, lista in juegos.items():
        n = 0
        for k, (mid, x) in enumerate(lista):
            n = n + 1 if k and lista[k - 1][1][2] == x[2] else 1
            if mid not in nuevas or x[12] < reciente:
                continue
            if x[11] > 0:
                out.append(tarjeta(f"💥 ¡Pentakill de {nombre[i]}!", MORADO, x[0], None, con(x)))
            if n in (5, 8) or (n >= 10 and n % 5 == 0):
                out.append(tarjeta(f"{'🔥' if x[2] else '🧊'} {nombre[i]} lleva {n} {'victorias' if x[2] else 'derrotas'} seguidas",
                                   VERDE if x[2] else ROJO, x[0], ahora[i][0], con(x)))
    return out

def avisar_discord(antes, players, ids_antes):
    """Publica las noticias nuevas en Discord si existe el secret DISCORD_WEBHOOK."""
    url = os.environ.get("DISCORD_WEBHOOK", "").strip()
    if not url:
        print("[i] Discord: sin DISCORD_WEBHOOK, no se envían avisos.")
        return
    try:
        matches = json.loads(SEASON_FILE.read_text(encoding="utf-8"))["matches"] if SEASON_FILE.exists() else {}
        nuevas = set(matches) - ids_antes if ids_antes else set()
        tarjetas = noticias_discord(antes, players, matches, nuevas)
        if os.environ.get("GITHUB_EVENT_NAME") == "workflow_dispatch":   # botón "Run workflow": mensaje de prueba
            tarjetas.insert(0, {"title": "✅ BetloteoQ conectado a Discord", "color": VERDE,
                                "description": "Aquí llegarán los ascensos, descensos, adelantamientos, pentakills y rachas."})
        for k in range(0, len(tarjetas), 10):   # Discord admite 10 tarjetas por mensaje
            body = json.dumps({"username": "Noticiero BetloteoQ", "embeds": tarjetas[k:k + 10],
                               "allowed_mentions": {"parse": []}}).encode()
            urllib.request.urlopen(urllib.request.Request(url, body, {"Content-Type": "application/json", "User-Agent": "soloq-bot"}), timeout=15)
            time.sleep(1)
        print(f"[i] Discord: {len(tarjetas)} avisos enviados.")
    except Exception as e:
        print(f"[!] No se pudo avisar a Discord: {e}")

def main():
    parser = argparse.ArgumentParser(description="Actualizar rangos de SoloQ Challenge vía Riot API")
    parser.add_argument("--api-key", help="Tu Riot Games API Key (de developer.riotgames.com)")
    parser.add_argument("--no-html", action="store_true", help="No reescribir index.html (la web lee players.json)")
    parser.add_argument("--mock", action="store_true", help="Simular actualización sin API key")
    args = parser.parse_args()

    if not PLAYERS_FILE.exists():
        print(f"[X] Error: No se encontró el archivo {PLAYERS_FILE}")
        sys.exit(1)

    with open(PLAYERS_FILE, "r", encoding="utf-8") as f:
        players = json.load(f)

    if args.mock:
        print("[*] Modo Simulación (Mock): Actualizando jugadores de prueba...")
        for p in players:
            p["wins"] += 1
            p["lp"] = min(100, p["lp"] + 18)
        with open(PLAYERS_FILE, "w", encoding="utf-8") as f:
            json.dump(players, f, indent=2, ensure_ascii=False)
        sync_with_html()
        print("[✓] Actualización mock completada.")
        return

    api_key = args.api_key or os.environ.get("RIOT_API_KEY", "").strip()
    if not api_key:
        print("[!] Por favor proporciona tu Riot API Key con: python update_ranks.py --api-key RGAPI-XXXX")
        print("    O usa: python update_ranks.py --mock para probar la sincronización.")
        sys.exit(1)

    champ_map = get_champion_name_map()
    updated_players = []
    failures = 0
    antes = {p["id"]: (p["tier"], p["division"], p["lp"],
                       [(h["tier"], h.get("division"), h.get("lp", 0), h.get("run")) for h in p.get("history", [])
                        if h.get("run") != "start" and h.get("wins") is not None and h.get("tier")]) for p in players}

    for player in players:
        try:
            p_updated = update_player_via_riot_api(player, api_key, champ_map)
            updated_players.append(p_updated)
        except urllib.error.HTTPError as e:
            print(f"[!] Error HTTP {e.code} al consultar a {player['name']}: {e.reason}")
            failures += 1
            updated_players.append(player)
        except Exception as e:
            print(f"[!] Error con {player['name']}: {e}")
            failures += 1
            updated_players.append(player)

    if failures == len(players):
        print("[X] Fallaron todos los jugadores (¿API key vencida o inválida?). No se guardó nada.")
        sys.exit(1)

    with open(PLAYERS_FILE, "w", encoding="utf-8") as f:
        json.dump(updated_players, f, indent=2, ensure_ascii=False)

    if not args.no_html:
        sync_with_html()
    ids_antes = set(json.loads(SEASON_FILE.read_text(encoding="utf-8")).get("matches", {})) if SEASON_FILE.exists() else set()
    update_season(updated_players, api_key)
    avisar_discord(antes, updated_players, ids_antes)
    print("\n[✓] ¡Todos los jugadores han sido procesados y guardados con éxito!")

if __name__ == "__main__":
    main()

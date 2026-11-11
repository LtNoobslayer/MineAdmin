import express from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const SERVERS_FILE = path.resolve(DATA_DIR, 'servers.json');

const INITIAL_DEFAULT_SERVERS = [
  {
    id: 'sandbox-smp',
    name: 'Survival SMP (Paper 1.21)',
    host: 'smp.sandbox.internal',
    port: 25565,
    rconPort: 25575,
    isSandbox: true,
    notes: 'Simulated high-activity survival community with active online players and real-time world events.',
    cachedStatus: {
      online: true,
      motd: '§a⛏ §lMineAdmin Survival SMP §r§7[1.21.1]\n§e§lNEW §6Nether Hub & Trading Outpost!',
      pingMs: 18,
      playersOnline: 7,
      playersMax: 50,
      version: 'Paper 1.21.1',
      tps: 19.98,
      memoryUsedMb: 3420,
      memoryMaxMb: 8192,
      cpuPercent: 14,
      uptime: '4d 18h 32m',
      weather: 'clear',
      timeOfDay: 'noon',
      timeTicks: 6000,
    },
  },
  {
    id: 'sandbox-creative',
    name: 'Mega Builders Creative',
    host: 'creative.sandbox.internal',
    port: 25566,
    rconPort: 25576,
    isSandbox: true,
    notes: 'PlotSquared creative world with massive structures and worldedit enabled.',
    cachedStatus: {
      online: true,
      motd: '§d✦ §bMega Builders Creative §7| §fPlots, WorldEdit & Voxels\n§aJoin the weekly megabuild contest!',
      pingMs: 24,
      playersOnline: 3,
      playersMax: 30,
      version: 'Purpur 1.21',
      tps: 20.0,
      memoryUsedMb: 2150,
      memoryMaxMb: 6144,
      cpuPercent: 8,
      uptime: '1d 06h 15m',
      weather: 'clear',
      timeOfDay: 'day',
      timeTicks: 2000,
    },
  },
];

function getStoredServers(): any[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SERVERS_FILE)) {
      const data = fs.readFileSync(SERVERS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    fs.writeFileSync(SERVERS_FILE, JSON.stringify(INITIAL_DEFAULT_SERVERS, null, 2), 'utf-8');
    return INITIAL_DEFAULT_SERVERS;
  } catch (err) {
    console.error('Error reading servers file', err);
    return INITIAL_DEFAULT_SERVERS;
  }
}

function saveStoredServers(servers: any[]): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(SERVERS_FILE, JSON.stringify(servers, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error saving servers file', err);
    return false;
  }
}

const app = express();
app.use(express.json());

// ==========================================
// MINECRAFT VARINT PROTOCOL UTILITIES
// ==========================================

function writeVarInt(val: number): Buffer {
  const bytes: number[] = [];
  while (true) {
    if ((val & 0xffffff80) === 0) {
      bytes.push(val);
      return Buffer.from(bytes);
    }
    bytes.push((val & 0x7f) | 0x80);
    val >>>= 7;
  }
}

function readVarInt(buffer: Buffer, offset = 0): { value: number; size: number } {
  let value = 0;
  let size = 0;
  let b: number;
  while (true) {
    if (offset + size >= buffer.length) {
      throw new Error('Buffer overrun while reading VarInt');
    }
    b = buffer.readUInt8(offset + size);
    value |= (b & 0x7f) << (size * 7);
    size++;
    if ((b & 0x80) === 0) {
      break;
    }
    if (size > 5) {
      throw new Error('VarInt too big');
    }
  }
  return { value, size };
}

// ==========================================
// REAL MINECRAFT SERVER LIST PING (SLP)
// ==========================================

async function pingMinecraftServer(host: string, port = 25565, timeoutMs = 4500): Promise<any> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const socket = new net.Socket();
    let isFinished = false;

    const cleanup = () => {
      if (!isFinished) {
        isFinished = true;
        try {
          socket.destroy();
        } catch (_) {}
      }
    };

    socket.setTimeout(timeoutMs);

    socket.on('timeout', () => {
      cleanup();
      resolve({
        online: false,
        pingMs: 0,
        error: `Connection to ${host}:${port} timed out after ${timeoutMs}ms`,
      });
    });

    socket.on('error', (err) => {
      cleanup();
      resolve({
        online: false,
        pingMs: 0,
        error: `Could not reach ${host}:${port} (${err.message})`,
      });
    });

    socket.connect(port, host, () => {
      const pingMs = Date.now() - startTime;
      
      // Construct Handshake Packet (ID 0x00)
      // Protocol version (e.g. 767 for 1.21), host, port, nextState (1 for status)
      const protocolVersion = writeVarInt(767);
      const hostBuffer = Buffer.from(host, 'utf8');
      const hostLength = writeVarInt(hostBuffer.length);
      const portBuffer = Buffer.alloc(2);
      portBuffer.writeUInt16BE(port, 0);
      const nextState = writeVarInt(1);

      const handshakePayload = Buffer.concat([
        Buffer.from([0x00]),
        protocolVersion,
        hostLength,
        hostBuffer,
        portBuffer,
        nextState,
      ]);
      const handshakePacket = Buffer.concat([
        writeVarInt(handshakePayload.length),
        handshakePayload,
      ]);

      // Construct Status Request Packet (ID 0x00)
      const statusRequestPacket = Buffer.from([0x01, 0x00]);

      socket.write(Buffer.concat([handshakePacket, statusRequestPacket]));
    });

    let receivedData = Buffer.alloc(0);

    socket.on('data', (chunk) => {
      receivedData = Buffer.concat([receivedData, chunk]);

      try {
        if (receivedData.length < 3) return;

        let offset = 0;
        const packetLength = readVarInt(receivedData, offset);
        offset += packetLength.size;

        if (receivedData.length < packetLength.value + packetLength.size) {
          // Awaiting more packets
          return;
        }

        const packetId = readVarInt(receivedData, offset);
        offset += packetId.size;

        if (packetId.value !== 0x00) {
          cleanup();
          resolve({ online: false, error: 'Unexpected packet ID received from server' });
          return;
        }

        const stringLength = readVarInt(receivedData, offset);
        offset += stringLength.size;

        const jsonString = receivedData.toString('utf8', offset, offset + stringLength.value);
        cleanup();

        const parsed = JSON.parse(jsonString);
        const pingMs = Date.now() - startTime;

        let motdText = '';
        if (typeof parsed.description === 'string') {
          motdText = parsed.description;
        } else if (parsed.description && parsed.description.text) {
          motdText = parsed.description.text;
        }

        resolve({
          online: true,
          pingMs,
          motd: motdText || 'A Minecraft Server',
          rawMotd: parsed.description,
          playersOnline: parsed.players?.online ?? 0,
          playersMax: parsed.players?.max ?? 20,
          samplePlayers: parsed.players?.sample || [],
          version: parsed.version?.name || 'Java Edition',
          protocol: parsed.version?.protocol,
          favicon: parsed.favicon,
        });
      } catch (err: any) {
        // If not enough data yet, continue reading until timeout
      }
    });
  });
}

// ==========================================
// SOURCE RCON CLIENT IMPLEMENTATION
// ==========================================

async function executeRconCommand(
  host: string,
  port: number,
  password = '',
  command: string,
  timeoutMs = 5000
): Promise<{ success: boolean; response: string; error?: string }> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let isFinished = false;

    const cleanup = () => {
      if (!isFinished) {
        isFinished = true;
        try {
          socket.destroy();
        } catch (_) {}
      }
    };

    socket.setTimeout(timeoutMs);

    socket.on('timeout', () => {
      cleanup();
      resolve({ success: false, response: '', error: 'RCON connection timed out' });
    });

    socket.on('error', (err) => {
      cleanup();
      resolve({ success: false, response: '', error: `RCON Socket error: ${err.message}` });
    });

    function createRconPacket(reqId: number, type: number, body: string): Buffer {
      const bodyBuf = Buffer.from(body, 'utf8');
      const length = 4 + 4 + bodyBuf.length + 2; // reqId + type + body + 2 null bytes
      const packet = Buffer.alloc(4 + length);
      packet.writeInt32LE(length, 0);
      packet.writeInt32LE(reqId, 4);
      packet.writeInt32LE(type, 8);
      bodyBuf.copy(packet, 12);
      packet.writeInt8(0, 12 + bodyBuf.length);
      packet.writeInt8(0, 12 + bodyBuf.length + 1);
      return packet;
    }

    const AUTH_REQ_ID = 1001;
    const EXEC_REQ_ID = 1002;
    let isAuthenticated = false;
    let accumulatedResponse = '';

    socket.connect(port, host, () => {
      // Send Type 3: SERVERDATA_AUTH
      const authPacket = createRconPacket(AUTH_REQ_ID, 3, password);
      socket.write(authPacket);
    });

    let buffer = Buffer.alloc(0);

    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);

      while (buffer.length >= 12) {
        const length = buffer.readInt32LE(0);
        if (buffer.length < 4 + length) {
          // Packet incomplete
          break;
        }

        const reqId = buffer.readInt32LE(4);
        const type = buffer.readInt32LE(8);
        const body = buffer.toString('utf8', 12, 4 + length - 2);

        buffer = buffer.slice(4 + length);

        if (!isAuthenticated) {
          if (reqId === -1) {
            cleanup();
            resolve({ success: false, response: '', error: 'RCON Authentication failed: Invalid password' });
            return;
          }
          if (reqId === AUTH_REQ_ID) {
            isAuthenticated = true;
            // Send Command Packet Type 2: SERVERDATA_EXECCOMMAND
            const cmdPacket = createRconPacket(EXEC_REQ_ID, 2, command);
            socket.write(cmdPacket);
          }
        } else {
          if (reqId === EXEC_REQ_ID) {
            accumulatedResponse += body;
            // Finish after receiving command output
            setTimeout(() => {
              cleanup();
              resolve({ success: true, response: accumulatedResponse.trim() });
            }, 100);
          }
        }
      }
    });
  });
}

// ==========================================
// STATEFUL SANDBOX SIMULATOR (Spigot / Paper)
// ==========================================

interface SandboxPlayer {
  uuid: string;
  username: string;
  ping: number;
  gamemode: 'survival' | 'creative' | 'adventure' | 'spectator';
  isOp: boolean;
  dimension: 'overworld' | 'the_nether' | 'the_end';
  coordinates: { x: number; y: number; z: number };
  health: number;
  food: number;
  joinedAt: string;
}

interface SandboxState {
  online: boolean;
  motd: string;
  tps: number;
  memoryUsedMb: number;
  memoryMaxMb: number;
  cpuPercent: number;
  uptime: string;
  weather: 'clear' | 'rain' | 'thunder';
  timeOfDay: 'day' | 'noon' | 'sunset' | 'night' | 'midnight';
  timeTicks: number;
  players: SandboxPlayer[];
  bannedPlayers: string[];
  whitelist: string[];
  whitelistEnabled: boolean;
  logs: Array<{ id: string; timestamp: string; level: 'INFO' | 'WARN' | 'ERROR' | 'CHAT' | 'COMMAND'; text: string; source: 'server' | 'admin' | 'player' }>;
}

const sandboxServers: Record<string, SandboxState> = {
  'sandbox-smp': {
    online: true,
    motd: '§a⛏ §lMineAdmin Survival SMP §r§7[1.21.1]\n§e§lNEW §6Nether Hub & Trading Outpost!',
    tps: 19.98,
    memoryUsedMb: 3420,
    memoryMaxMb: 8192,
    cpuPercent: 14,
    uptime: '4d 18h 32m',
    weather: 'clear',
    timeOfDay: 'noon',
    timeTicks: 6000,
    whitelistEnabled: true,
    bannedPlayers: ['Griefer999', 'SpamBot_X'],
    whitelist: ['Steve', 'Alex', 'EnderGamer99', 'DiamondMiner', 'RedstoneCrafter', 'NetherWalker', 'PixelMaster', 'ScouterSam'],
    players: [
      {
        uuid: '853c80ef-3c37-49fd-aa49-938b674adae6',
        username: 'Steve',
        ping: 22,
        gamemode: 'survival',
        isOp: false,
        dimension: 'overworld',
        coordinates: { x: 142, y: 68, z: -210 },
        health: 20,
        food: 18,
        joinedAt: '35m ago',
      },
      {
        uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5',
        username: 'Alex',
        ping: 34,
        gamemode: 'survival',
        isOp: true,
        dimension: 'overworld',
        coordinates: { x: 156, y: 64, z: -198 },
        health: 18,
        food: 20,
        joinedAt: '1h 12m ago',
      },
      {
        uuid: '4566e69f-c907-48ee-8d71-d7ba5aa00d20',
        username: 'EnderGamer99',
        ping: 68,
        gamemode: 'survival',
        isOp: false,
        dimension: 'the_nether',
        coordinates: { x: 12, y: 55, z: 89 },
        health: 14,
        food: 15,
        joinedAt: '48m ago',
      },
      {
        uuid: '616ab5b0-d1c9-4b69-80e9-b5f471d87f54',
        username: 'DiamondMiner',
        ping: 41,
        gamemode: 'survival',
        isOp: false,
        dimension: 'overworld',
        coordinates: { x: -340, y: 12, z: 512 },
        health: 20,
        food: 19,
        joinedAt: '2h 05m ago',
      },
      {
        uuid: '853c80ef-3c37-49fd-aa49-938b674ad999',
        username: 'RedstoneCrafter',
        ping: 18,
        gamemode: 'creative',
        isOp: true,
        dimension: 'overworld',
        coordinates: { x: 0, y: 70, z: 0 },
        health: 20,
        food: 20,
        joinedAt: '15m ago',
      },
      {
        uuid: '2a0a202c-4977-47ee-997e-128a394ec562',
        username: 'NetherWalker',
        ping: 85,
        gamemode: 'survival',
        isOp: false,
        dimension: 'the_nether',
        coordinates: { x: 110, y: 72, z: -45 },
        health: 16,
        food: 14,
        joinedAt: '22m ago',
      },
      {
        uuid: '92864445-5135-4cde-bc03-f467144e870e',
        username: 'PixelMaster',
        ping: 49,
        gamemode: 'adventure',
        isOp: false,
        dimension: 'the_end',
        coordinates: { x: 100, y: 49, z: 0 },
        health: 20,
        food: 17,
        joinedAt: '5m ago',
      },
    ],
    logs: [
      { id: 'l1', timestamp: '17:15:02', level: 'INFO', text: '[Server] Starting Minecraft server on *:25565 (Paper 1.21.1-R0.1)', source: 'server' },
      { id: 'l2', timestamp: '17:15:06', level: 'INFO', text: '[Server] Loading spawn area: 100%', source: 'server' },
      { id: 'l3', timestamp: '17:15:07', level: 'INFO', text: '[Server] Done (4.218s)! For help, type "help"', source: 'server' },
      { id: 'l4', timestamp: '17:18:22', level: 'INFO', text: 'Steve[/192.168.1.104:54210] logged in with entity id 248 at (142.5, 68.0, -210.3)', source: 'server' },
      { id: 'l5', timestamp: '17:18:23', level: 'INFO', text: 'Steve joined the game', source: 'server' },
      { id: 'l6', timestamp: '17:19:40', level: 'CHAT', text: '<Steve> Anyone at spawn? Setting up the community enchanting table.', source: 'player' },
      { id: 'l7', timestamp: '17:20:15', level: 'INFO', text: 'Alex[/192.168.1.112:54881] logged in with entity id 392', source: 'server' },
      { id: 'l8', timestamp: '17:20:16', level: 'INFO', text: 'Alex joined the game', source: 'server' },
      { id: 'l9', timestamp: '17:21:05', level: 'CHAT', text: '<Alex> I have 15 bookshelves ready, bringing them over now!', source: 'player' },
      { id: 'l10', timestamp: '17:24:33', level: 'INFO', text: 'EnderGamer99 entered the Nether dimension', source: 'server' },
    ],
  },
  'sandbox-creative': {
    online: true,
    motd: '§d✦ §bMega Builders Creative §7| §fPlots, WorldEdit & Voxels\n§aJoin the weekly megabuild contest!',
    tps: 20.0,
    memoryUsedMb: 2150,
    memoryMaxMb: 6144,
    cpuPercent: 8,
    uptime: '1d 06h 15m',
    weather: 'clear',
    timeOfDay: 'day',
    timeTicks: 2000,
    whitelistEnabled: false,
    bannedPlayers: [],
    whitelist: [],
    players: [
      {
        uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5',
        username: 'Alex',
        ping: 28,
        gamemode: 'creative',
        isOp: true,
        dimension: 'overworld',
        coordinates: { x: 400, y: 65, z: 120 },
        health: 20,
        food: 20,
        joinedAt: '30m ago',
      },
      {
        uuid: '853c80ef-3c37-49fd-aa49-938b674ad999',
        username: 'RedstoneCrafter',
        ping: 20,
        gamemode: 'creative',
        isOp: true,
        dimension: 'overworld',
        coordinates: { x: 420, y: 70, z: 140 },
        health: 20,
        food: 20,
        joinedAt: '12m ago',
      },
      {
        uuid: '616ab5b0-d1c9-4b69-80e9-b5f471d87f54',
        username: 'DiamondMiner',
        ping: 35,
        gamemode: 'creative',
        isOp: false,
        dimension: 'overworld',
        coordinates: { x: 380, y: 64, z: 90 },
        health: 20,
        food: 20,
        joinedAt: '1h 05m ago',
      },
    ],
    logs: [
      { id: 'c1', timestamp: '16:00:00', level: 'INFO', text: '[PlotSquared] Loaded 45 plots in world "plots"', source: 'server' },
      { id: 'c2', timestamp: '16:00:02', level: 'INFO', text: '[Server] Server started on port 25566', source: 'server' },
      { id: 'c3', timestamp: '16:20:10', level: 'CHAT', text: '<Alex> Testing out the new sandstone cathedral facade', source: 'player' },
    ],
  },
};

function formatNow(): string {
  const d = new Date();
  return d.toTimeString().split(' ')[0];
}

interface ServerConsoleLog {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'CHAT' | 'COMMAND';
  text: string;
  source: 'server' | 'admin' | 'player';
}

const liveServerLogs: Record<string, ServerConsoleLog[]> = {};

function addServerLog(serverId: string, entry: ServerConsoleLog): void {
  if (!liveServerLogs[serverId]) {
    liveServerLogs[serverId] = [];
  }
  liveServerLogs[serverId].push(entry);
  if (liveServerLogs[serverId].length > 200) {
    liveServerLogs[serverId] = liveServerLogs[serverId].slice(-200);
  }
}

function getServerLogs(serverId: string, host = '', rconPort = 25575): ServerConsoleLog[] {
  if (!liveServerLogs[serverId] || liveServerLogs[serverId].length === 0) {
    const now = formatNow();
    liveServerLogs[serverId] = [
      {
        id: 'init_1_' + Date.now(),
        timestamp: now,
        level: 'INFO',
        text: `[RCON Console] Session active for ${host ? `${host}:${rconPort}` : serverId}`,
        source: 'server',
      },
      {
        id: 'init_2_' + Date.now(),
        timestamp: now,
        level: 'INFO',
        text: '[Tip] Type /help to see available commands or use the autocomplete chips.',
        source: 'server',
      },
    ];
  }
  return liveServerLogs[serverId];
}

function parsePlayerNames(text: string): string[] {
  if (!text) return [];
  const clean = text.replace(/§[0-9a-fk-or]/gi, '').trim();
  const colonIdx = clean.lastIndexOf(':');
  if (colonIdx === -1) return [];
  const afterColon = clean.slice(colonIdx + 1).trim();
  if (!afterColon) return [];
  return afterColon
    .split(',')
    .map((n) => n.trim())
    .filter((n) => n.length > 0 && !n.includes(' '));
}

function parseWhitelistNames(text: string): string[] {
  if (!text) return [];
  const clean = text.replace(/§[0-9a-fk-or]/gi, '').trim();
  if (clean.toLowerCase().includes('no whitelisted')) return [];
  const colonIdx = clean.lastIndexOf(':');
  if (colonIdx === -1) return [];
  const afterColon = clean.slice(colonIdx + 1).trim();
  if (!afterColon) return [];
  return afterColon
    .split(',')
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
}

function processSandboxCommand(serverId: string, command: string): { output: string; status: SandboxState } {
  let s = sandboxServers[serverId];
  if (!s) {
    s = sandboxServers['sandbox-smp'];
  }

  const rawCmd = command.startsWith('/') ? command.slice(1).trim() : command.trim();
  const tokens = rawCmd.split(/\s+/);
  const root = tokens[0]?.toLowerCase();
  const now = formatNow();

  // Record command in log
  s.logs.push({
    id: 'cmd_' + Date.now(),
    timestamp: now,
    level: 'COMMAND',
    text: `[RCON Console]: /${rawCmd}`,
    source: 'admin',
  });

  let output = '';

  switch (root) {
    case 'help': {
      output = 'Available commands: /gamemode, /kick, /ban, /pardon, /op, /deop, /tp, /weather, /time, /whitelist, /say, /give, /save-all, /stop, /list, /tps';
      break;
    }
    case 'list': {
      const names = s.players.map((p) => p.username).join(', ');
      output = `There are ${s.players.length} of a max of 50 players online: ${names}`;
      break;
    }
    case 'tps': {
      output = `§6TPS from last 1m, 5m, 15m: §a${s.tps.toFixed(2)}, §a19.99, §a20.00\n§7Memory: §e${s.memoryUsedMb}MB§7/§e${s.memoryMaxMb}MB §7(§a${Math.round((s.memoryUsedMb / s.memoryMaxMb) * 100)}%§7)`;
      break;
    }
    case 'say': {
      const msg = tokens.slice(1).join(' ');
      output = `[Server] ${msg}`;
      s.logs.push({
        id: 'say_' + Date.now(),
        timestamp: now,
        level: 'CHAT',
        text: `[Server] ${msg}`,
        source: 'server',
      });
      break;
    }
    case 'gamemode': {
      const mode = tokens[1]?.toLowerCase();
      const targetName = tokens[2] || 'Steve';
      const player = s.players.find((p) => p.username.toLowerCase() === targetName.toLowerCase());

      if (!mode || !['survival', 'creative', 'adventure', 'spectator'].includes(mode)) {
        output = 'Usage: /gamemode <survival|creative|adventure|spectator> [player]';
      } else if (!player) {
        output = `No player was found with name "${targetName}"`;
      } else {
        player.gamemode = mode as any;
        output = `Set game mode of ${player.username} to ${mode.charAt(0).toUpperCase() + mode.slice(1)} Mode`;
        s.logs.push({
          id: 'gm_' + Date.now(),
          timestamp: now,
          level: 'INFO',
          text: `[Server: ${output}]`,
          source: 'server',
        });
      }
      break;
    }
    case 'kick': {
      const targetName = tokens[1];
      const reason = tokens.slice(2).join(' ') || 'Kicked by an operator';
      const idx = s.players.findIndex((p) => p.username.toLowerCase() === targetName?.toLowerCase());
      if (idx !== -1) {
        const removed = s.players.splice(idx, 1)[0];
        output = `Kicked ${removed.username}: ${reason}`;
        s.logs.push({
          id: 'kick_' + Date.now(),
          timestamp: now,
          level: 'WARN',
          text: `[Server: Kicked ${removed.username} for "${reason}"]`,
          source: 'server',
        });
      } else {
        output = `Player "${targetName}" is not online`;
      }
      break;
    }
    case 'ban': {
      const targetName = tokens[1];
      const reason = tokens.slice(2).join(' ') || 'Banned by an operator';
      if (!targetName) {
        output = 'Usage: /ban <player> [reason]';
      } else {
        s.bannedPlayers.push(targetName);
        const idx = s.players.findIndex((p) => p.username.toLowerCase() === targetName.toLowerCase());
        if (idx !== -1) {
          s.players.splice(idx, 1);
        }
        output = `Banned player ${targetName}: ${reason}`;
        s.logs.push({
          id: 'ban_' + Date.now(),
          timestamp: now,
          level: 'WARN',
          text: `[Server: Banned ${targetName} for "${reason}"]`,
          source: 'server',
        });
      }
      break;
    }
    case 'pardon': {
      const targetName = tokens[1];
      const idx = s.bannedPlayers.findIndex((b) => b.toLowerCase() === targetName?.toLowerCase());
      if (idx !== -1) {
        s.bannedPlayers.splice(idx, 1);
        output = `Unbanned player ${targetName}`;
      } else {
        output = `Player ${targetName} is not banned`;
      }
      break;
    }
    case 'op': {
      const targetName = tokens[1];
      const player = s.players.find((p) => p.username.toLowerCase() === targetName?.toLowerCase());
      if (!targetName) {
        output = 'Usage: /op <player>';
      } else {
        if (player) player.isOp = true;
        output = `Made ${targetName} a server operator`;
        s.logs.push({
          id: 'op_' + Date.now(),
          timestamp: now,
          level: 'INFO',
          text: `[Server: Made ${targetName} a server operator]`,
          source: 'server',
        });
      }
      break;
    }
    case 'deop': {
      const targetName = tokens[1];
      const player = s.players.find((p) => p.username.toLowerCase() === targetName?.toLowerCase());
      if (!targetName) {
        output = 'Usage: /deop <player>';
      } else {
        if (player) player.isOp = false;
        output = `Made ${targetName} no longer a server operator`;
        s.logs.push({
          id: 'deop_' + Date.now(),
          timestamp: now,
          level: 'INFO',
          text: `[Server: Made ${targetName} no longer a server operator]`,
          source: 'server',
        });
      }
      break;
    }
    case 'tp':
    case 'teleport': {
      const target = tokens[1];
      const dest = tokens[2];
      output = `Teleported ${target || 'player'} to ${dest || 'spawn coordinates (0, 70, 0)'}`;
      break;
    }
    case 'weather': {
      const w = tokens[1]?.toLowerCase();
      if (['clear', 'rain', 'thunder'].includes(w)) {
        s.weather = w as any;
        output = `Set weather to ${w}`;
        s.logs.push({
          id: 'wea_' + Date.now(),
          timestamp: now,
          level: 'INFO',
          text: `[Server: Set weather to ${w}]`,
          source: 'server',
        });
      } else {
        output = 'Usage: /weather <clear|rain|thunder>';
      }
      break;
    }
    case 'time': {
      if (tokens[1] === 'set') {
        const t = tokens[2]?.toLowerCase();
        if (t === 'day') {
          s.timeOfDay = 'day';
          s.timeTicks = 1000;
          output = 'Set time to 1000 (day)';
        } else if (t === 'noon') {
          s.timeOfDay = 'noon';
          s.timeTicks = 6000;
          output = 'Set time to 6000 (noon)';
        } else if (t === 'night') {
          s.timeOfDay = 'night';
          s.timeTicks = 13000;
          output = 'Set time to 13000 (night)';
        } else if (t === 'midnight') {
          s.timeOfDay = 'midnight';
          s.timeTicks = 18000;
          output = 'Set time to 18000 (midnight)';
        } else {
          output = `Set time to ${tokens[2] || '0'}`;
        }
      } else {
        output = `The time is ${s.timeTicks} ticks (${s.timeOfDay})`;
      }
      break;
    }
    case 'whitelist': {
      const sub = tokens[1]?.toLowerCase();
      const target = tokens[2];
      if (sub === 'on') {
        s.whitelistEnabled = true;
        output = 'Whitelist is now turned on';
      } else if (sub === 'off') {
        s.whitelistEnabled = false;
        output = 'Whitelist is now turned off';
      } else if (sub === 'add' && target) {
        if (!s.whitelist.includes(target)) s.whitelist.push(target);
        output = `Added ${target} to the whitelist`;
      } else if (sub === 'remove' && target) {
        s.whitelist = s.whitelist.filter((w) => w.toLowerCase() !== target.toLowerCase());
        output = `Removed ${target} from the whitelist`;
      } else if (sub === 'list') {
        output = `There are ${s.whitelist.length} whitelisted player(s): ${s.whitelist.join(', ')}`;
      } else if (sub === 'reload') {
        output = 'Reloaded the whitelist from disk';
      } else {
        output = 'Usage: /whitelist <on|off|add|remove|list|reload>';
      }
      break;
    }
    case 'give': {
      const player = tokens[1] || '@a';
      const item = tokens[2] || 'minecraft:diamond';
      const amount = tokens[3] || '1';
      output = `Gave ${amount} [${item}] to ${player}`;
      break;
    }
    case 'save-all': {
      output = 'Saving the game (Flush: immediate)... Saved the game';
      s.logs.push({
        id: 'save_' + Date.now(),
        timestamp: now,
        level: 'INFO',
        text: '[Server: Saved the game]',
        source: 'server',
      });
      break;
    }
    case 'stop': {
      output = 'Stopping the server... Disconnecting all active players... Saving world chunks... Done. Server halted.';
      s.online = false;
      s.players = [];
      s.logs.push({
        id: 'stop_' + Date.now(),
        timestamp: now,
        level: 'WARN',
        text: '[Server] Stopping the server',
        source: 'server',
      });
      s.logs.push({
        id: 'stop2_' + Date.now(),
        timestamp: now,
        level: 'INFO',
        text: '[Server] Saving chunks for level "world"... Saved.',
        source: 'server',
      });
      // Auto-reboot sandbox after 8 seconds so user can continue testing
      setTimeout(() => {
        s.online = true;
        s.players = [
          {
            uuid: '853c80ef-3c37-49fd-aa49-938b674adae6',
            username: 'Steve',
            ping: 22,
            gamemode: 'survival',
            isOp: false,
            dimension: 'overworld',
            coordinates: { x: 142, y: 68, z: -210 },
            health: 20,
            food: 18,
            joinedAt: 'just now',
          },
          {
            uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5',
            username: 'Alex',
            ping: 34,
            gamemode: 'survival',
            isOp: true,
            dimension: 'overworld',
            coordinates: { x: 156, y: 64, z: -198 },
            health: 18,
            food: 20,
            joinedAt: 'just now',
          },
        ];
        s.logs.push({
          id: 'reboot_' + Date.now(),
          timestamp: formatNow(),
          level: 'INFO',
          text: '[Server] Done (3.114s)! Server rebooted successfully.',
          source: 'server',
        });
      }, 8000);
      break;
    }
    case 'reload': {
      output = 'Please note that this command is not supported and may cause issues when using some plugins. Reloading server... Reload complete!';
      s.logs.push({
        id: 'rel_' + Date.now(),
        timestamp: now,
        level: 'WARN',
        text: '[Server] Reload complete.',
        source: 'server',
      });
      break;
    }
    default: {
      output = `Unknown or incomplete command, see below for error\n${command}<--[HERE]`;
      break;
    }
  }

  // Cap logs at 100 entries
  if (s.logs.length > 100) {
    s.logs = s.logs.slice(-100);
  }

  return { output, status: s };
}

// ==========================================
// REST API ROUTES
// ==========================================

// Ping a Minecraft server (real TCP or sandbox)
app.post('/api/minecraft/ping', async (req, res) => {
  const { host, port = 25565, isSandbox = false, serverId } = req.body;

  if (isSandbox) {
    const s = sandboxServers[serverId || 'sandbox-smp'] || sandboxServers['sandbox-smp'];
    return res.json({
      online: s.online,
      motd: s.motd,
      pingMs: Math.floor(15 + Math.random() * 12),
      playersOnline: s.players.length,
      playersMax: 50,
      version: 'Paper 1.21.1',
      samplePlayers: s.players.map((p) => ({ name: p.username, id: p.uuid })),
      tps: s.tps,
      memoryUsedMb: s.memoryUsedMb,
      memoryMaxMb: s.memoryMaxMb,
      cpuPercent: s.cpuPercent,
      uptime: s.uptime,
      weather: s.weather,
      timeOfDay: s.timeOfDay,
      timeTicks: s.timeTicks,
    });
  }

  if (!host) {
    return res.status(400).json({ online: false, error: 'Host is required' });
  }

  try {
    const result = await pingMinecraftServer(host, Number(port));
    res.json(result);
  } catch (err: any) {
    res.json({ online: false, pingMs: 0, error: err.message || 'Ping failed' });
  }
});

// Execute RCON Command (real TCP or sandbox) with console log history tracking
app.post('/api/minecraft/rcon', async (req, res) => {
  const { host, port = 25575, password = '', command = '', isSandbox = false, serverId } = req.body;

  if (!command) {
    return res.status(400).json({ success: false, error: 'Command is required' });
  }

  const sId = serverId || (isSandbox ? 'sandbox-smp' : `live_${host}_${port}`);
  const now = formatNow();

  // Log outgoing command
  addServerLog(sId, {
    id: 'cmd_' + Date.now(),
    timestamp: now,
    level: 'COMMAND',
    text: command.startsWith('/') ? command : `/${command}`,
    source: 'admin',
  });

  if (isSandbox) {
    const { output } = processSandboxCommand(serverId || 'sandbox-smp', command);
    const s = sandboxServers[serverId || 'sandbox-smp'] || sandboxServers['sandbox-smp'];
    return res.json({
      success: true,
      response: output,
      logs: s.logs,
    });
  }

  if (!host) {
    return res.status(400).json({ success: false, error: 'Host is required for live RCON' });
  }

  try {
    const result = await executeRconCommand(host, Number(port), password, command);
    if (result.success && result.response) {
      const lines = result.response.split('\n');
      for (const line of lines) {
        if (line.trim()) {
          addServerLog(sId, {
            id: 'resp_' + Math.random().toString(36).substring(2, 9),
            timestamp: now,
            level: 'INFO',
            text: line.trim(),
            source: 'server',
          });
        }
      }
    } else if (!result.success) {
      addServerLog(sId, {
        id: 'err_' + Date.now(),
        timestamp: now,
        level: 'ERROR',
        text: `[Error] ${result.error || 'Command failed'}`,
        source: 'server',
      });
    }

    res.json({
      ...result,
      logs: getServerLogs(sId, host, Number(port)),
    });
  } catch (err: any) {
    addServerLog(sId, {
      id: 'err_' + Date.now(),
      timestamp: now,
      level: 'ERROR',
      text: `[Error] ${err.message || 'RCON execution failed'}`,
      source: 'server',
    });
    res.json({
      success: false,
      response: '',
      error: err.message || 'RCON execution failed',
      logs: getServerLogs(sId, host, Number(port)),
    });
  }
});

// Live Server Synchronizer: queries players, whitelist, and console logs
app.post('/api/minecraft/live-sync', async (req, res) => {
  const { serverId, host, port = 25565, rconPort = 25575, rconPassword = '', isSandbox = false } = req.body;
  const sId = serverId || (isSandbox ? 'sandbox-smp' : `live_${host}_${rconPort}`);

  const storedServers = getStoredServers();
  const matchedServer = storedServers.find((s: any) => s.id === serverId || (host && s.host === host));
  const worldSpawn = isSandbox
    ? (serverId === 'sandbox-creative' ? { x: 400, y: 65, z: 120 } : { x: 140, y: 68, z: -200 })
    : (matchedServer?.worldSpawn || null);

  if (isSandbox) {
    const s = sandboxServers[serverId || 'sandbox-smp'] || sandboxServers['sandbox-smp'];
    return res.json({
      players: s.players,
      whitelist: s.whitelist,
      whitelistEnabled: s.whitelistEnabled,
      logs: s.logs,
      online: s.online,
      worldSpawn,
    });
  }

  // Live Server Synchronization
  let players: any[] = [];
  let whitelist: string[] = [];
  let whitelistEnabled = true;

  // 1. If RCON is configured, query live server data
  let liveTps: number | null = null;
  let liveTimeTicks: number | null = null;
  let liveTimeOfDay: string | null = null;

  if (host && rconPassword) {
    try {
      // Query player names
      const listRes = await executeRconCommand(host, Number(rconPort), rconPassword, '/list', 3000);
      if (listRes.success && listRes.response) {
        const names = parsePlayerNames(listRes.response);
        // Live server players without placeholder vitals
        players = names.map((name) => ({
          uuid: 'uuid_' + name.toLowerCase(),
          username: name,
          joinedAt: 'Online',
        }));
      }

      // Query whitelist
      const wlRes = await executeRconCommand(host, Number(rconPort), rconPassword, '/whitelist list', 3000);
      if (wlRes.success && wlRes.response) {
        whitelist = parseWhitelistNames(wlRes.response);
        whitelistEnabled = !wlRes.response.toLowerCase().includes('whitelist is off');
      }

      // Query live TPS (/tps supported on Paper/Spigot/Purpur)
      const tpsRes = await executeRconCommand(host, Number(rconPort), rconPassword, '/tps', 3000);
      if (tpsRes.success && tpsRes.response) {
        const cleanTps = tpsRes.response.replace(/§[0-9a-fk-or]/gi, '');
        // Match numbers like 19.98 or 20.0
        const match = cleanTps.match(/([\d\.]+)/);
        if (match) {
          const val = parseFloat(match[1]);
          if (!isNaN(val)) {
            liveTps = Math.min(20, Math.max(0, val));
          }
        }
      }

      // Query live world daytime ticks
      const timeRes = await executeRconCommand(host, Number(rconPort), rconPassword, '/time query daytime', 3000);
      if (timeRes.success && timeRes.response) {
        const cleanTime = timeRes.response.replace(/§[0-9a-fk-or]/gi, '');
        const match = cleanTime.match(/is\s+(\d+)/i);
        if (match) {
          const ticks = parseInt(match[1], 10);
          if (!isNaN(ticks)) {
            liveTimeTicks = ticks;
            if (ticks < 1000) liveTimeOfDay = 'day';
            else if (ticks < 6000) liveTimeOfDay = 'day';
            else if (ticks < 12000) liveTimeOfDay = 'noon';
            else if (ticks < 13000) liveTimeOfDay = 'sunset';
            else if (ticks < 18000) liveTimeOfDay = 'night';
            else liveTimeOfDay = 'midnight';
          }
        }
      }
    } catch (err) {
      console.error('Error during live-sync RCON queries', err);
    }
  }

  // 2. Fallback to Server List Ping sample if players empty
  if (players.length === 0 && host) {
    try {
      const pingRes = await pingMinecraftServer(host, Number(port), 3000);
      if (pingRes.online && Array.isArray(pingRes.samplePlayers) && pingRes.samplePlayers.length > 0) {
        players = pingRes.samplePlayers.map((sp: any) => ({
          uuid: sp.id || 'uuid_' + sp.name.toLowerCase(),
          username: sp.name,
          joinedAt: 'Online',
        }));
      }
    } catch (_) {}
  }

  res.json({
    players,
    whitelist,
    whitelistEnabled,
    logs: getServerLogs(sId, host, Number(rconPort)),
    worldSpawn,
    tps: liveTps,
    timeTicks: liveTimeTicks,
    timeOfDay: liveTimeOfDay,
  });
});


// Fetch live Sandbox detailed state (players, logs, stats, whitelist)
app.get('/api/minecraft/sandbox/state', (req, res) => {
  const serverId = (req.query.serverId as string) || 'sandbox-smp';
  const s = sandboxServers[serverId] || sandboxServers['sandbox-smp'];
  res.json(s);
});

// Execute Sandbox Command directly
app.post('/api/minecraft/sandbox/command', (req, res) => {
  const { serverId = 'sandbox-smp', command } = req.body;
  if (!command) {
    return res.status(400).json({ error: 'Command is required' });
  }
  const result = processSandboxCommand(serverId, command);
  res.json(result);
});

// Fetch persistent saved servers
app.get('/api/minecraft/servers', (_req, res) => {
  const servers = getStoredServers();
  res.json({ success: true, servers });
});

// Save persistent servers
app.post('/api/minecraft/servers', (req, res) => {
  const { servers } = req.body;
  if (!Array.isArray(servers)) {
    return res.status(400).json({ success: false, error: 'servers must be an array' });
  }
  const success = saveStoredServers(servers);
  res.json({ success, servers });
});

// ==========================================
// STATIC ASSETS / VITE DEV INTEGRATION
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MineAdmin server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();

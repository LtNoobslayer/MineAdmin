# MineAdmin Mobile — Java Minecraft Server Manager

A mobile-first administration console and remote command center for Java Minecraft server owners, featuring multi-server status telemetry, connected player management, live RCON console with in-game-style slash-command autocomplete, one-tap administrative macros, and destructive command safety confirmations.

### User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural and design choices have been confirmed and incorporated:
> - **Destructive Command Safety Interceptor**: Commands that alter administrative privileges, disconnect players, or halt/reload the server (e.g. `/stop`, `/restart`, `/reload`, `/op`, `/deop`, `/ban`, `/ban-ip`, `/kick`, `/whitelist off`, `/kill @a`) will automatically trigger a safety confirmation dialog displaying the exact command, target player, and potential consequence before being dispatched over RCON.
> - **Zero Placeholder Policy**: Any info box that is not showing a live value or one pulled from the server is fixed to query live data or removed entirely. No fake CPU/memory/uptime/health/ping values are displayed when unpolled.
> - **In-Place Editable World Spawn Point**: Administrators can configure and edit world spawn coordinates directly in the Server Details view at any time, with options to clear coordinates or synchronize directly to the server via `/setworldspawn`.
> - **Connection Architecture**: Direct RCON and Server Status Ping through an Express proxy backend, coupled with an interactive high-fidelity Sandbox Demo mode (simulating Spigot/Paper server events and active players) so you can test and administer immediately on mobile without entering credentials first.
> - **Feature Scope**: Full admin toolkit covering real-time server status, live interactive RCON console with in-game slash autocomplete, connected player list with drill-down actions (Kick, Ban, OP, Teleport, Give, Gamemode), Whitelist manager, and rapid one-tap macro presets.
> - **Visual Theme**: Modern dark console aesthetic featuring deep obsidian canvas backgrounds (`#0B0F12`), stone structural surfaces (`#131B22`), crisp tabular typography, and subtle Minecraft emerald (`#10B981`) and redstone/amethyst accents for clean mobile readability.

---

### 1. Overview & Core Concept

- **What It Does**: Enables Minecraft server administrators to manage, monitor, and troubleshoot Java edition servers directly from smartphones or mobile browsers. Users can monitor server uptime, latency, RAM/player metrics, inspect online player skins and coordinates/gamemodes, execute console commands with tab-autocomplete suggestions and syntax hints, and trigger recurring maintenance tasks with a single tap.
- **Destructive Command Guard**: Protects against accidental taps or erroneous mobile typing. Any action or typed command identified as destructive (such as granting OP, kicking/banning users, clearing inventories, or stopping the server) requires a dedicated two-step confirmation prompt.
- **Target Audience / Persona**: Server owners, realm/network administrators, and community moderators running Spigot, Paper, Purpur, Fabric, Forge, or Vanilla Java servers who need quick emergency response tools and console access when away from their desktop PCs.
- **Key Value**: Eliminates the frustration of typing clunky syntax on mobile touchscreens through an intelligent command palette with command auto-completion, parameter hints, player name pills, and one-tap quick moderation actions with fail-safe guards.

---

### 2. User Experience & Visual Design

#### Key User Flows
1. **Multi-Server Dashboard & Drill-Down**:
   - The user opens the app to a clean list of managed Minecraft servers (e.g., *Survival SMP*, *Creative Hub*, *Hardcore Realm*, *Test Sandbox*).
   - Each card displays real-time connection state (Online / Offline / Querying), MOTD preview with Minecraft color code formatting (`§a`, `§6`, etc.), current ping latency (ms), and active player count `[14/50]`.
   - Tapping any server opens the drill-down view with sticky sub-navigation tabs: **Status & Metrics**, **Console & RCON**, **Players**, **Admin Macros**, and **Whitelist / Settings**.
2. **Interactive RCON Console with Slash-Command Autocomplete**:
   - Resembles an authentic server terminal with color-coded log levels (`[INFO]`, `[WARN]`, `[ERROR]`, `[CHAT]`).
   - The bottom input bar includes a dynamic autocomplete popup. As the user types `/`, a list of Minecraft commands (`/gamemode`, `/kick`, `/ban`, `/op`, `/whitelist`, `/teleport`, `/weather`, `/time`, `/give`, `/kill`, `/say`, `/stop`, etc.) appears above the keyboard with short syntax explanations.
   - Pressing `Tab` or tapping an autocomplete chip inserts the token and displays dynamic argument hints (e.g., typing `/gamemode ` suggests `survival`, `creative`, `adventure`, `spectator` followed by `@a` or online player usernames).
   - Log history retains previous sent commands with quick up/down recall buttons designed specifically for touch screens.
3. **Destructive Command Safety Interceptor Modal**:
   - When sending a command either via the console bar or player action buttons:
     - If the command starts with or matches high-impact patterns (`/stop`, `/op <player>`, `/deop <player>`, `/ban`, `/kick`, `/reload`, `/kill @a`, etc.), an alert sheet slides up.
     - Displays the command syntax in bold monospace with a clear warning: *"Granting operator status gives full console privileges"* or *"Stopping will disconnect all 14 active players"*.
     - Requires tapping a distinct "Confirm Execution" button (styled with redstone crimson) before transmitting to the server.
4. **Player Moderation & Drill-Down Drawer**:
   - Displays all connected players with their 3D/2D avatars (via Minotar / Crafatar player skin rendering), ping, world/dimension (Overworld, Nether, The End), and current gamemode.
   - Tapping a player slides open a bottom action sheet with instant admin actions: *Kick*, *Ban*, *Promote/Demote OP* (with confirmation), *Teleport to Spawn / Player*, *Change Gamemode*, *Whisper*, and *Clear Inventory*.
5. **One-Tap Macro Presets**:
   - Quick-action buttons for common maintenance:
     - **Server Broadcast**: Send custom `/say` or `/title` announcements with preset templates (e.g., "Server restart in 5 minutes!").
     - **World Management**: Toggle weather (`clear`, `rain`, `thunder`), set time (`day`, `night`, `noon`), and force world save (`/save-all`).
     - **Difficulty & Rules**: Toggle keepInventory, mobGriefing, and difficulty on the fly.
6. **Server Setup & Sandbox Switcher**:
   - Add new servers with Host/IP, Server Port (default `25565`), RCON Port (default `25575`), and RCON Password.
   - Instant "Sandbox Mode" switch that provisions a simulated Paper 1.21 server with active virtual players responding to console commands, weather changes, and kicks in real time.

#### Visual Identity & Theme
- **Aesthetic Direction**: Modern Dark Operations Console with subtle Minecraft fantasy touches. Utilitarian, crisp, high-contrast, designed to prevent eye fatigue during late-night server emergencies.
- **Color Palette**:
  - Dominant Canvas (60%): `#090D10` (Deep Void Obsidian)
  - Structural Surfaces (30%): `#111820` (Obsidian Slate card fill), `#1F2937` (Subtle hairline borders)
  - Accents & Semantics (10%):
    - Emerald Green (`#10B981`): Online status, success, XP bar level, verified tokens
    - Redstone Crimson (`#EF4444`): Offline status, kick/ban actions, console warnings/errors, destructive confirmation buttons
    - Ender Pearl Violet (`#8B5CF6`): Teleportation, dimension tags, operator rank
    - Gold Nugget (`#F59E0B`): Server ping warning, high memory usage, MOTD highlights
- **Typography & Hierarchy**:
  - Headings & Wordmark: `Plus Jakarta Sans` (bold, clean geometric grotesque)
  - UI Labels & Controls: `Plus Jakarta Sans` (regular/medium, 14–16px touch friendly)
  - Console Terminal & Data: `JetBrains Mono` with `tabular-nums` for precise alignment of server metrics, coordinates, timestamps, and command syntax.
- **Ergonomics & Touch Targets**:
  - Full adherence to 44px minimum touch hitboxes.
  - Sticky bottom action bars capped under 15% mobile viewport height.
  - Autocomplete bar positioned right above the mobile keyboard zone for effortless thumb tapping.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Dual Execution Engine (Express Proxy + Rich Sandbox Simulator)**
  - *Chosen Approach*: Implement an Express backend proxy route for real TCP Minecraft Server Status Ping and RCON protocol sockets, alongside a built-in stateful Sandbox Engine for instant mobile evaluation.
  - *Why*: Browsers cannot establish raw TCP connections to ports 25565/25575 due to Web security sandboxes. The backend proxy handles real socket handshakes when users provide real server credentials, while the Sandbox Engine lets anyone test console output, autocomplete, and moderation without configuring firewall ports upfront.
  - *Alternatives Considered*: Client-only WebSocket gateway (requires the user to install a custom plugin on their server; too restrictive for vanilla or un-modded servers).
- **Decision 2: Destructive Action Interception Layer**
  - *Chosen Approach*: Regex and command AST analyzer in the client dispatcher that tags commands with safety levels (`SAFE`, `WARN`, `DESTRUCTIVE`). Destructive commands pause dispatch and trigger a modal with parameter context before execution.
  - *Why*: On mobile devices, fat-finger errors or accidental taps on a macro/autocomplete chip can accidentally stop a 50-player server or grant full operator privileges.
- **Decision 3: Mobile-First Autocomplete Engine with Parameter Prediction**
  - *Chosen Approach*: Client-side Lexer & Autocomplete Trie matching standard Minecraft 1.20+ command syntax trees.
  - *Why*: In-game chat autocomplete is one of Minecraft's most celebrated features. Implementing parameter prediction (suggesting `/gamemode` -> `creative` -> `[player]`) makes typing on a phone 5x faster and prevents syntax errors.
- **Decision 4: Local Storage Persistence with Export/Import**
  - *Chosen Approach*: Store configured server lists, favorite macros, and command history securely in client `localStorage` with JSON export/import.
  - *Why*: Privacy-preserving and zero-configuration—users' server passwords stay strictly on their device without requiring third-party account registration.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

#### System Architecture & Flow

```
┌────────────────────────────────────────────────────────────────────────┐
│                          Mobile Browser Client                         │
│                                                                        │
│  ┌─────────────────────────┐             ┌──────────────────────────┐  │
│  │   Multi-Server View     │             │  Drill-Down Detail View  │  │
│  │  - Server Cards & MOTD  │────────────>│  - Metrics & Status      │  │
│  │  - Quick Health Checks  │             │  - Console & Autocomplete│  │
│  │  - Server Add/Edit Form │             │  - Players & Moderation  │  │
│  └─────────────────────────┘             │  - Macros & Whitelist    │  │
│                                          └──────────────┬───────────┘  │
│                                                         │              │
│  ┌──────────────────────────────────────────────────────┴───────────┐  │
│  │             Destructive Command Safety Interceptor               │  │
│  │  Checks: /stop, /op, /deop, /ban, /kick, /reload, /kill @a       │  │
│  │  -> Prompts User Confirmation Modal with Risk Summary            │  │
│  └──────────────────────────────────────────────────────┬───────────┘  │
│                                                         │ (On Confirm) │
│  ┌──────────────────────────────────────────────────────┴───────────┐  │
│  │              Command Autocomplete & Lexer Engine                 │  │
│  │  (Trie search, parameter hints, online player name injection)    │  │
│  └──────────────────────────────┬───────────────────────────────────┘  │
└─────────────────────────────────┼──────────────────────────────────────┘
                                  │ API Requests (/api/ping, /api/rcon)
                                  ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        Node / Express Backend                          │
│                                                                        │
│  ┌──────────────────────────────┐       ┌───────────────────────────┐  │
│  │    Minecraft Ping Prober     │       │    RCON Protocol Client   │  │
│  │  - TCP Handshake Packet 0x00 │       │  - Packet Auth (Type 3)   │  │
│  │  - Status Response JSON MOTD │       │  - Command Exec (Type 2)  │  │
│  │  - Player count & Favicon    │       │  - Response capture       │  │
│  └──────────────────────────────┘       └───────────────────────────┘  │
│                                 ▲                                      │
│                                 │ (If Sandbox Mode)                    │
│  ┌──────────────────────────────┴───────────────────────────────────┐  │
│  │             Stateful Paper/Spigot Sandbox Simulator              │  │
│  │  - Live world ticks, player join/leave, simulated chat logs      │  │
│  │  - Full command interpreter (/gamemode, /kick, /op, /weather)    │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

#### Destructive Ruleset Configuration
```typescript
interface DestructiveRule {
  pattern: RegExp;
  title: string;
  warning: string;
  impactLevel: 'CRITICAL' | 'HIGH';
}

const DESTRUCTIVE_RULES: DestructiveRule[] = [
  { pattern: /^\/?(stop|shutdown)/i, title: 'Stop Server', warning: 'Halts the server process and disconnects all connected players.', impactLevel: 'CRITICAL' },
  { pattern: /^\/?restart/i, title: 'Restart Server', warning: 'Restarts the server process immediately.', impactLevel: 'CRITICAL' },
  { pattern: /^\/?reload(\s+confirm)?/i, title: 'Reload Server Plugins', warning: 'Reloading server plugins can cause state desyncs or memory leaks.', impactLevel: 'HIGH' },
  { pattern: /^\/?op\s+(\S+)/i, title: 'Grant Server Operator', warning: 'Gives the target player full console and admin permissions on the server.', impactLevel: 'CRITICAL' },
  { pattern: /^\/?deop\s+(\S+)/i, title: 'Revoke Server Operator', warning: 'Revokes operator privileges from the target player.', impactLevel: 'HIGH' },
  { pattern: /^\/?ban(-ip)?\s+(\S+)/i, title: 'Ban Player/IP', warning: 'Prevents the player or IP address from ever reconnecting.', impactLevel: 'HIGH' },
  { pattern: /^\/?kick\s+(\S+)/i, title: 'Kick Player', warning: 'Forcefully disconnects the player from the current session.', impactLevel: 'HIGH' },
  { pattern: /^\/?kill\s+(@a|@e)/i, title: 'Kill Entities/Players', warning: 'Kills all players or entities in the active worlds.', impactLevel: 'CRITICAL' },
  { pattern: /^\/?whitelist\s+(off|reload)/i, title: 'Alter Whitelist State', warning: 'Disabling or reloading whitelist can expose the server or alter access.', impactLevel: 'HIGH' },
];
```

#### Step-by-Step Implementation Strategy
1. **Server-Side API**: Build lightweight TCP client handlers in Node/Express for Minecraft 1.7-1.21 Server List Ping (SLP) and Source RCON protocol packets with proper timeout handling and safety guards.
2. **Stateful Sandbox Engine**: Include pre-seeded realistic Minecraft servers (Survival SMP with simulated live players, Creative World, etc.) so full interactivity is demonstrable out of the box.
3. **Safety Interceptor Modal**: Implement modal confirmation for destructive commands before executing via RCON or Sandbox dispatch.
4. **Responsive Mobile Shell**: Build the mobile viewport header, bottom tab bar, and server list card container with emerald accents and dark obsidian surfaces.
5. **Interactive Console & Autocomplete**: Implement a terminal display with auto-scroll, log search/filter, and a floating predictive autocomplete palette that updates as you type `/` commands.
6. **Player Management & Quick Actions**: Build the player list drawer with avatar heads, status pills, and one-tap kick/ban/op/tp modals.
7. **Macro Pad & Whitelist Hub**: Provide one-tap world saves, announcement popups, weather changes, and whitelist toggles.

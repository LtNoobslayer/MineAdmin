# MineAdmin

**MineAdmin** (`com.mineadmin.mobile`) is a standalone Android administration app for Minecraft: Java Edition servers. It communicates directly from your phone over raw TCP sockets using Minecraft Server List Ping (SLP) and Source RCON—with zero cloud backends, zero external relays, and zero telemetry.

---

## Features

- **Direct On-Device TCP Ping & RCON**
  - Custom Java Capacitor plugin (`MinecraftRconPlugin`) executes Server List Ping (1.7+) handshakes and multi-packet Source RCON commands straight from your device.
  - Parses formatted MOTD (`§` color codes), latency, server version, player counts, live TPS (where supported), and world time.
- **Dual Public & Private (LAN) IP Auto-Failover**
  - Save both a **Public Host / IP** and a **Private / LAN IP** for each server.
  - Concurrently races both endpoints on launch, refresh, and app resume, binding the session to whichever responds online first and automatically failing over between home Wi-Fi and cellular data.
- **Version-Aware Console, Autocomplete & World Context**
  - Live-synced terminal output with level filters (`ALL`, `INFO`, `WARN`, `ERROR`, `CHAT`), command history navigation, and online player completion.
  - Full vanilla Java Edition slash command autocomplete that adapts to each server's detected or manually selected Minecraft version (`1.13.2` through `26.3+`).
  - Designate default and custom worlds/dimensions per server (defaulting to `world`, `world_nether`, `world_the_end`) to automatically populate world-dependent commands—using `/time set <value> <world>` on `26.1+` servers or `/execute in <dimension> run ...` where legacy syntax or namespaced dimensions apply.
  - Automatically translates `/help` to `?` when dispatched to the RCON console.
- **Player Moderation, Persistent Focus, Admin Macros & Whitelist**
  - Top-to-bottom stacked server navigation (`Overview`, `RCON Console`, `Players`, `Admin Macros`, `Whitelist`) optimized for single-scroll mobile use.
  - Tap any live player to open a persistent focus view for rapid multi-step moderation (gamemode changes, OP/de-OP, heal/feed, clear inventory, whisper, kick, ban, teleport to configured world spawn) without kicking back to the player list after each action. On supported servers, opening or refreshing the modal also runs a one-time `/data get entity` inspection to display live gamemode, coordinates, dimension, health, and food level.
  - One-tap version- and world-aware Admin Macros (weather, time of day, daylight cycle rules, broadcasts, save/reload/restart/stop) and live Whitelist management.
- **Destructive Command Safety Guard**
  - Intercepts high-risk commands (`/stop`, `/restart`, `/reload`, `/op`, `/deop`, `/ban`, `/ban-ip`, `/kick`, `/kill @a/@e`, `/clear`, `/whitelist off`)—including `/execute ... run` wrappers—with confirmation prompts before sending over RCON.
  - Extra multi-step verification protects `/op` grants and disabling the safety guard itself.
- **Settings, Encrypted Credential Vault & Backups**
  - Dedicated **Settings** screen (alongside **Servers** and **Vault**) containing Sandbox Demo visibility controls, the Destructive Command Protection toggle, JSON configuration export/import (`mineadmin_servers.json` via Android's native file picker), and device architecture info.
  - RCON passwords are encrypted at rest on-device with AES-256-GCM, Android cloud backup is disabled (`android:allowBackup="false"`), and an optional Master PIN lock screen (with optional Android Fingerprint / Face biometric unlock) protects app access.
- **Offline Sandbox Mode**
  - Built-in in-memory simulated Paper server for safely testing the UI, commands, player focus actions, macros, and safety guards without a live server.

---

## Minecraft Server Setup

To administer a live Java Edition server, enable RCON in your server's `server.properties`:

```properties
enable-rcon=true
rcon.port=25575
rcon.password=your_strong_password
```

Ensure your firewall/router allows TCP traffic from your phone to:
- **Game Port** (default `25565`) for status pings
- **RCON Port** (default `25575`) for console commands and live player/whitelist sync

> **Security Tip:** If you manage a home-hosted server without exposing RCON to the public internet, set your server's local LAN address as the **Private / LAN IP** (or tunnel over a personal VPN such as WireGuard or Tailscale).

---

## Installing via GitHub Releases

The **Build Android APK** workflow (`.github/workflows/build-apk.yml`) builds both full releases and development pre-releases:
1. **Full Releases (`v*.*.*` tags or manual `release` dispatch):** Pushing a version tag (e.g., `v1.0.0`) or running **Actions → Build Android APK → Run workflow** with **`release_type: release`** builds a ProGuard-shrunk, release-signed APK (`MineAdmin-v1.0.0.apk`) and App Bundle (`MineAdmin-v1.0.0.aab`) and publishes them as a full GitHub Release.
2. **Pre-Release Debug Builds (`main` / `master`):** Pushes to the main branches publish debug APKs under the **`latest`** pre-release tag (`app-debug.apk`) and retain build artifacts for 30 days under the **Actions** tab.

> **Upgrading from a pre-release build to `v1.0.0+`:** Because debug and release APKs use different signing keys, back up your server list first via **Settings → Export Config JSON**, uninstall the pre-release APK, install the release APK, and import your JSON backup.

---

## Building from Source

### Prerequisites
- **Node.js** 22+
- **Java JDK** 21 (Temurin recommended)
- **Android SDK** (`platforms;android-36`, `platform-tools`, minimum Android 7.0 / API 24)

### Build Steps

```bash
# 1. Install dependencies
npm install

# 2. Type-check and build the frontend bundle
npm run lint
npm run build

# 3. Sync web assets into the Android project
npx cap sync android

# 4. Build the debug APK (or assembleRelease with release keystore env vars)
cd android
chmod +x gradlew
./gradlew assembleDebug
```

The compiled APKs will be generated at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
android/app/build/outputs/apk/release/app-release.apk
```

---

## Tech Stack

- **Mobile Runtime:** Capacitor 8 (`@capacitor/android`, `@capacitor/core`)
- **Native Transport:** Custom Java Capacitor Plugin (`MinecraftRconPlugin.java`) using `java.net.Socket`
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion

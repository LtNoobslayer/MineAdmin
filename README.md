# MineAdmin

**MineAdmin** (`com.mineadmin.mobile`) is a standalone Android administration app for Minecraft: Java Edition servers. It communicates directly from your phone over raw TCP sockets using Minecraft Server List Ping (SLP) and Source RCON—with zero cloud backends, zero external relays, and zero telemetry.

---

## Features

- **Direct On-Device TCP Ping & RCON**
  - Native Android Capacitor plugin (`MinecraftRconPlugin`) executes Server List Ping (1.7+) handshakes and multi-packet Source RCON commands straight from your device.
  - Parses formatted MOTD (`§` color codes), latency, server version, player counts, and live TPS (where supported).
- **Dual Public & Private (LAN) IP Auto-Failover**
  - Save both a **Public Host / IP** and a **Private / LAN IP** for each server.
  - Concurrently pings both endpoints on launch, refresh, and app resume, binding the session to whichever responds online first and automatically failing over if you switch between home Wi-Fi and cellular data.
- **RCON Console & Command Autocomplete**
  - Live-synced terminal output with level filters (`ALL`, `INFO`, `WARN`, `ERROR`, `CHAT`), command history navigation, and slash command + online player autocomplete.
- **Destructive Command Safety Guard**
  - Intercepts high-risk commands (e.g., `/stop`, `/op`, `/ban`) with a two-step confirmation prompt before sending them over RCON.
- **Player Moderation, Macros & Whitelist Control**
  - View connected players and run quick actions (gamemode changes, OP/de-OP, kick, ban, teleport to configured world spawn).
  - Run one-tap environment macros (weather, time of day, broadcast announcements) and manage server whitelists.
- **On-Device Encrypted Credential Vault**
  - RCON passwords are encrypted locally with AES-256-GCM before storage, with Android cloud backup disabled (`android:allowBackup="false"`), an optional Master PIN lock screen, and JSON config export/import.
- **Offline Sandbox Mode**
  - Includes an in-memory simulated Paper server so you can test the UI, commands, and workflows safely without connecting to a live server.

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

> **Security Tip:** If you manage a home-hosted server without exposing RCON to the public internet, configure your server's local LAN IP as the **Private / LAN IP** (or tunnel over a personal VPN such as WireGuard/Tailscale).

---

## Installing via GitHub Releases

Every push to `main` or `master` automatically runs the **Build Android APK** workflow (`.github/workflows/build-apk.yml`):
1. Downloads are published to the repository's **Releases** page under the **`latest`** tag (`app-debug.apk`).
2. Full build artifacts (`mineadmin-mobile-apk`) are also retained for 30 days under the **Actions** tab.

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

# 2. Build the frontend bundle
npm run build

# 3. Sync web assets into the Android project
npx cap sync android

# 4. Build the debug APK
cd android
chmod +x gradlew
./gradlew assembleDebug
```

The compiled APK will be generated at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Tech Stack

- **Mobile Runtime:** Capacitor 8 (`@capacitor/android`, `@capacitor/core`)
- **Native Transport:** Custom Java Capacitor Plugin (`MinecraftRconPlugin.java`) using standard `java.net.Socket`
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons

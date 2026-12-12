import React, { useState, useEffect } from 'react';
import { X, Server, Wifi, CheckCircle2, AlertCircle, ShieldCheck, Eye, EyeOff, Lock, Globe, Home, Compass, Plus } from 'lucide-react';
import { MinecraftServer } from '../types/minecraft';
import { encryptSecret, decryptSecret, isEncryptedSecret } from '../utils/cryptoVault';
import { clearSessionHost, testDualServerPing } from '../utils/apiClient';
import {
  DEFAULT_WORLD_NAMES,
  WORLD_PRESETS,
  MINECRAFT_VERSION_PRESETS,
  getNormalizedWorlds,
} from '../utils/commandAutocomplete';

interface ServerModalProps {
  initialServer?: MinecraftServer | null;
  onClose: () => void;
  onSave: (server: MinecraftServer) => void;
}

export const ServerModal: React.FC<ServerModalProps> = ({
  initialServer,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialServer?.name || '');
  const [host, setHost] = useState(initialServer?.host || '');
  const [privateHost, setPrivateHost] = useState(initialServer?.privateHost || '');
  const [port, setPort] = useState(initialServer?.port ? String(initialServer.port) : '25565');
  const [rconPort, setRconPort] = useState(initialServer?.rconPort ? String(initialServer.rconPort) : '25575');
  const [rconPassword, setRconPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSandbox, setIsSandbox] = useState(initialServer?.isSandbox || false);
  const [notes, setNotes] = useState(initialServer?.notes || '');
  const [spawnX, setSpawnX] = useState(initialServer?.worldSpawn ? String(initialServer.worldSpawn.x) : '');
  const [spawnY, setSpawnY] = useState(initialServer?.worldSpawn ? String(initialServer.worldSpawn.y) : '');
  const [spawnZ, setSpawnZ] = useState(initialServer?.worldSpawn ? String(initialServer.worldSpawn.z) : '');
  const [worldNames, setWorldNames] = useState<string[]>(
    getNormalizedWorlds(initialServer?.worldNames, initialServer?.activeWorld)
  );
  const [activeWorld, setActiveWorld] = useState<string>(
    initialServer?.activeWorld || DEFAULT_WORLD_NAMES[0]
  );
  const [newWorldInput, setNewWorldInput] = useState('');
  const [autoApplyWorldContext, setAutoApplyWorldContext] = useState<boolean>(
    initialServer?.autoApplyWorldContext ?? true
  );
  const [minecraftVersion, setMinecraftVersion] = useState<string>(
    initialServer?.minecraftVersion || ''
  );

  const [testingPing, setTestingPing] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (initialServer) {
      setName(initialServer.name);
      setHost(initialServer.host || '');
      setPrivateHost(initialServer.privateHost || '');
      setPort(String(initialServer.port));
      setRconPort(String(initialServer.rconPort));
      setIsSandbox(initialServer.isSandbox);
      setNotes(initialServer.notes || '');

      if (initialServer.rconPassword) {
        if (isEncryptedSecret(initialServer.rconPassword)) {
          decryptSecret(initialServer.rconPassword).then((plain) => {
            setRconPassword(plain);
          });
        } else {
          setRconPassword(initialServer.rconPassword);
        }
      } else {
        setRconPassword('');
      }

      if (initialServer.worldSpawn) {
        setSpawnX(String(initialServer.worldSpawn.x));
        setSpawnY(String(initialServer.worldSpawn.y));
        setSpawnZ(String(initialServer.worldSpawn.z));
      } else {
        setSpawnX('');
        setSpawnY('');
        setSpawnZ('');
      }

      const normWorlds = getNormalizedWorlds(initialServer.worldNames, initialServer.activeWorld);
      setWorldNames(normWorlds);
      setActiveWorld(initialServer.activeWorld || normWorlds[0] || DEFAULT_WORLD_NAMES[0]);
      setAutoApplyWorldContext(initialServer.autoApplyWorldContext ?? true);
      setMinecraftVersion(initialServer.minecraftVersion || '');
    }
  }, [initialServer]);

  const handleAddWorld = (candidate?: string) => {
    const val = (candidate ?? newWorldInput).trim();
    if (!val) return;
    setWorldNames((prev) => {
      if (prev.some((w) => w.toLowerCase() === val.toLowerCase())) return prev;
      return [...prev, val];
    });
    if (!activeWorld) {
      setActiveWorld(val);
    }
    if (candidate === undefined) {
      setNewWorldInput('');
    }
  };

  const handleRemoveWorld = (target: string) => {
    setWorldNames((prev) => {
      const next = prev.filter((w) => w !== target);
      if (activeWorld === target) {
        setActiveWorld(next[0] || '');
      }
      return next;
    });
  };

  const handleTest = async () => {
    if (!isSandbox && !host.trim() && !privateHost.trim()) {
      setTestResult({ success: false, message: 'Enter at least a Public Host or Private LAN IP first.' });
      return;
    }
    setTestingPing(true);
    setTestResult(null);

    try {
      const res = await testDualServerPing(host.trim(), privateHost.trim(), Number(port) || 25565, isSandbox);
      setTestResult({
        success: res.online,
        message: res.message,
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Failed to ping server',
      });
    } finally {
      setTestingPing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) return;

    const cleanPublic = host.trim();
    const cleanPrivate = privateHost.trim();
    if (!isSandbox && !cleanPublic && !cleanPrivate) {
      setFormError('Please enter at least a Public Host or a Private LAN IP.');
      return;
    }

    let worldSpawn: { x: number; y: number; z: number } | null = null;
    if (
      spawnX.trim() !== '' &&
      spawnY.trim() !== '' &&
      spawnZ.trim() !== '' &&
      !isNaN(Number(spawnX)) &&
      !isNaN(Number(spawnY)) &&
      !isNaN(Number(spawnZ))
    ) {
      worldSpawn = {
        x: Math.round(Number(spawnX)),
        y: Math.round(Number(spawnY)),
        z: Math.round(Number(spawnZ)),
      };
    } else if (initialServer?.worldSpawn) {
      worldSpawn = initialServer.worldSpawn;
    }

    let finalPassword = undefined;
    let isVaultProtected = false;
    if (rconPassword && rconPassword.trim()) {
      finalPassword = await encryptSecret(rconPassword.trim());
      isVaultProtected = true;
    }

    const serverId = initialServer?.id || 'srv_' + Date.now();
    clearSessionHost(serverId);

    const normalizedWorldList = Array.from(
      new Set(worldNames.map((w) => w.trim()).filter(Boolean))
    );
    const resolvedWorlds = normalizedWorldList.length > 0 ? normalizedWorldList : [...DEFAULT_WORLD_NAMES];
    const resolvedActiveWorld = activeWorld && resolvedWorlds.includes(activeWorld)
      ? activeWorld
      : resolvedWorlds[0];

    const newServer: MinecraftServer = {
      id: serverId,
      name: name.trim(),
      host: isSandbox ? (cleanPublic || 'smp.sandbox.internal') : cleanPublic,
      privateHost: isSandbox ? undefined : (cleanPrivate || undefined),
      activeHost: undefined,
      activeRoute: undefined,
      port: Number(port) || 25565,
      rconPort: Number(rconPort) || 25575,
      rconPassword: finalPassword,
      isVaultProtected,
      isSandbox,
      worldSpawn,
      worldNames: resolvedWorlds,
      activeWorld: resolvedActiveWorld,
      autoApplyWorldContext,
      minecraftVersion: minecraftVersion.trim() || undefined,
      notes: notes.trim(),
      cachedStatus: initialServer?.cachedStatus,
    };

    onSave(newServer);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-th-backdrop backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-th-surface border border-th-border rounded-2xl p-5 sm:p-6 shadow-2xl text-th-ink-2 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-th-border mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-th-accent-tint border border-th-accent-border text-th-accent-text">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-th-ink">
                {initialServer ? 'Edit Minecraft Server' : 'Add Minecraft Server'}
              </h3>
              <p className="text-xs text-th-ink-subtle">Configure network addresses & RCON access</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-th-ink-subtle hover:text-th-ink rounded-lg hover:bg-th-elevated transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Server Name */}
          <div>
            <label className="text-xs font-semibold text-th-ink-muted block mb-1">Server Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Survival SMP, Home Server"
              className="w-full bg-th-inset border border-th-border rounded-xl px-3.5 py-2.5 text-sm text-th-ink placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
              required
            />
          </div>

          {/* Sandbox Toggle */}
          <div className="p-3 bg-th-inset-soft border border-th-border rounded-xl flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-th-ink block">Sandbox Mode</span>
              <span className="text-[11px] text-th-ink-subtle block">
                Simulate active players, TPS, and events without live server ports
              </span>
            </div>
            <input
              type="checkbox"
              checked={isSandbox}
              onChange={(e) => setIsSandbox(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
          </div>

          {!isSandbox && (
            <>
              {/* Public Host & Game Port */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="text-xs font-semibold text-th-ink-muted flex items-center gap-1.5 mb-1">
                      <Globe className="w-3.5 h-3.5 text-th-accent-text" />
                      <span>Public Host / IP</span>
                    </label>
                    <input
                      type="text"
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                      placeholder="play.example.com or 203.0.113.5"
                      className="w-full bg-th-inset border border-th-border rounded-xl px-3.5 py-2 text-sm text-th-ink placeholder:text-th-ink-dim font-mono focus:outline-none focus:border-th-accent-btn-border"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-th-ink-muted block mb-1">Game Port</label>
                    <input
                      type="number"
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      placeholder="25565"
                      className="w-full bg-th-inset border border-th-border rounded-xl px-3.5 py-2 text-sm text-th-ink font-mono focus:outline-none focus:border-th-accent-btn-border"
                    />
                  </div>
                </div>

                {/* Private / LAN IP */}
                <div>
                  <label className="text-xs font-semibold text-th-ink-muted flex items-center gap-1.5 mb-1">
                    <Home className="w-3.5 h-3.5 text-th-info-text" />
                    <span>Private / LAN IP</span>
                    <span className="text-[10px] font-normal text-th-ink-dim">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={privateHost}
                    onChange={(e) => setPrivateHost(e.target.value)}
                    placeholder="192.168.1.50 or 10.0.0.25"
                    className="w-full bg-th-inset border border-th-border rounded-xl px-3.5 py-2 text-sm text-th-ink placeholder:text-th-ink-dim font-mono focus:outline-none focus:border-th-info-btn"
                  />
                  <p className="text-[11px] text-th-ink-subtle mt-1 leading-snug">
                    Save both to switch automatically between local Wi-Fi and remote cellular data using whichever responds first.
                  </p>
                </div>

                {formError && (
                  <div className="p-2.5 rounded-xl bg-th-danger-tint border border-th-danger-border text-th-danger-soft text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-th-danger-text" />
                    <span>{formError}</span>
                  </div>
                )}
              </div>

              {/* RCON Credentials with Hardware Encryption Vault */}
              <div className="pt-2 border-t border-th-border-soft space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="text-xs font-semibold text-th-ink-muted block mb-1">RCON Port</label>
                    <input
                      type="number"
                      value={rconPort}
                      onChange={(e) => setRconPort(e.target.value)}
                      placeholder="25575"
                      className="w-full bg-th-inset border border-th-border rounded-xl px-3.5 py-2 text-sm text-th-ink font-mono focus:outline-none focus:border-th-accent-btn-border"
                    />
                  </div>
                  <div className="col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-th-ink-muted">RCON Password</label>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-[11px] text-th-ink-subtle hover:text-th-accent-text flex items-center gap-1 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{showPassword ? 'Hide' : 'Reveal'}</span>
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={rconPassword}
                        onChange={(e) => setRconPassword(e.target.value)}
                        placeholder="Console RCON secret"
                        className="w-full bg-th-inset border border-th-border rounded-xl px-3.5 py-2 pr-8 text-sm text-th-ink placeholder:text-th-ink-dim font-mono focus:outline-none focus:border-th-accent-btn-border"
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-th-accent-text pointer-events-none">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Vault Notice Badge */}
                <div className="p-2.5 rounded-xl bg-th-accent-tint border border-th-accent-border flex items-start gap-2 text-[11px]">
                  <ShieldCheck className="w-4 h-4 text-th-accent-text shrink-0 mt-0.5" />
                  <div>
                    <span className="text-th-accent-soft font-semibold block">Protected by AES-256 On-Device Vault</span>
                    <span className="text-th-ink-subtle block mt-0.5 leading-snug">
                      Passwords are encrypted before storage and never sent to cloud servers. Only decrypted locally on demand.
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* World Spawn Point (Optional) */}
          <div className="pt-2 border-t border-th-border-soft">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-th-ink-muted">World Spawn Coordinates (Optional)</label>
              <span className="text-[10px] text-th-ink-dim">For "TP to Spawn" buttons</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <input
                  type="number"
                  value={spawnX}
                  onChange={(e) => setSpawnX(e.target.value)}
                  placeholder="X (e.g. 100)"
                  className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink font-mono placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
                />
              </div>
              <div>
                <input
                  type="number"
                  value={spawnY}
                  onChange={(e) => setSpawnY(e.target.value)}
                  placeholder="Y (e.g. 64)"
                  className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink font-mono placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
                />
              </div>
              <div>
                <input
                  type="number"
                  value={spawnZ}
                  onChange={(e) => setSpawnZ(e.target.value)}
                  placeholder="Z (e.g. -200)"
                  className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink font-mono placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
                />
              </div>
            </div>
          </div>

          {/* Designated Worlds / Dimensions & Game Version */}
          <div className="pt-2 border-t border-th-border-soft space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-th-ink-muted flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-th-accent-text" />
                  <span>Worlds / Dimensions</span>
                </label>
                <span className="text-[10px] text-th-ink-dim">Tap tag to set active target</span>
              </div>
              <p className="text-[11px] text-th-ink-subtle mb-2 leading-snug">
                Used to auto-populate world arguments and target console commands like <code className="text-th-accent-text">/time</code> or <code className="text-th-accent-text">/weather</code>.
              </p>

              {/* Saved world tags */}
              <div className="flex flex-wrap gap-1.5 mb-2">
                {worldNames.map((world) => {
                  const isSelected = activeWorld === world;
                  return (
                    <div
                      key={world}
                      className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg border text-[11px] font-mono transition-colors ${
                        isSelected
                          ? 'bg-th-accent-tint border-th-accent-btn-border text-th-accent-soft font-semibold'
                          : 'bg-th-inset border-th-border text-th-ink-muted hover:border-th-border-strong'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveWorld(world)}
                        className="text-left"
                        title="Set as active console target world"
                      >
                        {isSelected ? `✓ ${world}` : world}
                      </button>
                      {worldNames.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveWorld(world)}
                          className="p-0.5 text-th-ink-dim hover:text-th-danger-text rounded"
                          aria-label={`Remove ${world}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add custom world input */}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newWorldInput}
                  onChange={(e) => setNewWorldInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddWorld();
                    }
                  }}
                  placeholder="Add world ID (e.g. minecraft:overworld, resource_dim)"
                  className="flex-1 bg-th-inset border border-th-border rounded-xl px-3 py-1.5 text-xs text-th-ink font-mono placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
                />
                <button
                  type="button"
                  onClick={() => handleAddWorld()}
                  className="px-3 py-1.5 bg-th-elevated hover:bg-th-hover border border-th-border-strong rounded-xl text-xs font-semibold text-th-ink-2 flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {/* Quick preset chips for unadded worlds */}
              {WORLD_PRESETS.some((p) => !worldNames.includes(p)) && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {WORLD_PRESETS.filter((p) => !worldNames.includes(p)).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleAddWorld(preset)}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-th-inset-soft hover:bg-th-elevated border border-th-border text-th-ink-subtle hover:text-th-accent-soft transition-colors"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-apply world context toggle */}
            <div className="p-2.5 bg-th-inset-soft border border-th-border rounded-xl flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-th-ink block">Auto-Target Active World in Console</span>
                <span className="text-[11px] text-th-ink-subtle block leading-snug">
                  Automatically scope world-dependent console commands to the selected world
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoApplyWorldContext}
                onChange={(e) => setAutoApplyWorldContext(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
              />
            </div>

            {/* Game Version Override */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-th-ink-muted">Command Autocomplete Version</label>
                {initialServer?.cachedStatus?.version && (
                  <span className="text-[10px] text-th-accent-text font-mono">
                    Detected: {initialServer.cachedStatus.version}
                  </span>
                )}
              </div>
              <select
                value={minecraftVersion}
                onChange={(e) => setMinecraftVersion(e.target.value)}
                className="w-full bg-th-inset border border-th-border rounded-xl px-3 py-2 text-xs text-th-ink font-mono focus:outline-none focus:border-th-accent-btn-border"
              >
                <option value="">
                  Auto-detect from Server Ping{initialServer?.cachedStatus?.version ? ` (${initialServer.cachedStatus.version})` : ''}
                </option>
                {MINECRAFT_VERSION_PRESETS.map((ver) => (
                  <option key={ver} value={ver}>
                    Minecraft Java {ver}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Test Ping Action */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testingPing}
              className="w-full py-2 px-3 bg-th-elevated hover:bg-th-hover border border-th-border-strong rounded-xl text-xs font-semibold text-th-ink-2 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Wifi className={`w-3.5 h-3.5 ${testingPing ? 'animate-pulse text-th-accent-text' : 'text-th-ink-subtle'}`} />
              <span>{testingPing ? 'Testing Addresses...' : 'Test Connection Ping'}</span>
            </button>

            {testResult && (
              <div
                className={`mt-2 p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                  testResult.success
                    ? 'bg-th-accent-tint border-th-accent-border text-th-accent-soft'
                    : 'bg-th-danger-tint border-th-danger-border text-th-danger-soft'
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-th-accent-text mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-th-danger-text mt-0.5" />
                )}
                <span className="leading-snug">{testResult.message}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-3 border-t border-th-border">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-th-elevated hover:bg-th-hover text-th-ink-muted text-xs font-semibold rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-th-accent-btn hover:bg-th-accent-btn-hover text-white text-xs font-semibold rounded-xl shadow-sm transition-all active:scale-[0.98]"
            >
              Save Server
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

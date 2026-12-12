import React, { useState, useEffect, useRef } from 'react';
import {
  Server,
  Plus,
  RefreshCw,
  Terminal,
  ShieldCheck,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Users,
  KeyRound,
  Settings,
  Fingerprint,
} from 'lucide-react';
import { MinecraftServer, ConnectedPlayer, DestructiveCommandCheck, NetworkRoute } from './types/minecraft';
import {
  loadServers,
  saveServers,
  loadHideSandbox,
  saveHideSandbox,
  loadDestructiveGuardEnabled,
  saveDestructiveGuardEnabled,
  loadThemePreference,
  saveThemePreference,
} from './utils/storage';
import {
  AppThemePreference,
  ResolvedAppTheme,
  applyAppTheme,
  resolveAppTheme,
} from './utils/theme';
import { checkDestructiveCommand } from './utils/destructiveGuard';
import {
  decryptSecret,
  isEncryptedSecret,
  hasMasterPin,
  verifyMasterPin,
  isBiometricUnlockEnabled,
} from './utils/cryptoVault';
import {
  safePostApi,
  isNativeAndroid,
  clearSessionHost,
  exportConfigNative,
  getBiometricAvailability,
  promptBiometricUnlock,
} from './utils/apiClient';

import { Navbar } from './components/Navbar';
import { ServerCard } from './components/ServerCard';
import { ServerDetailView } from './components/ServerDetailView';
import { SettingsView } from './components/SettingsView';
import { DestructiveConfirmModal } from './components/DestructiveConfirmModal';
import { PlayerActionModal } from './components/PlayerActionModal';
import { ServerModal } from './components/ServerModal';
import { BroadcastModal } from './components/BroadcastModal';
import { VaultSecurityModal } from './components/VaultSecurityModal';

export default function App() {
  const [servers, setServers] = useState<MinecraftServer[]>([]);
  const [activePage, setActivePage] = useState<'servers' | 'settings'>('servers');
  const [selectedServer, setSelectedServer] = useState<MinecraftServer | null>(null);
  const [selectedServerTab, setSelectedServerTab] = useState<string>('overview');
  const [hideSandbox, setHideSandbox] = useState<boolean>(() => loadHideSandbox());
  const [destructiveGuardEnabled, setDestructiveGuardEnabled] = useState<boolean>(() =>
    loadDestructiveGuardEnabled()
  );
  const [themePreference, setThemePreference] = useState<AppThemePreference>(() =>
    loadThemePreference()
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedAppTheme>(() =>
    resolveAppTheme(loadThemePreference())
  );

  // Master PIN & Biometric Vault Lock State
  const [hasPinConfigured, setHasPinConfigured] = useState<boolean>(() => hasMasterPin());
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(() => isBiometricUnlockEnabled());
  const [biometricAvailable, setBiometricAvailable] = useState<boolean>(false);
  const [isBiometricPrompting, setIsBiometricPrompting] = useState<boolean>(false);
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(() => hasMasterPin());
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const biometricAutoPromptedRef = useRef(false);

  // Modals
  const [isVaultModalOpen, setIsVaultModalOpen] = useState(false);
  const [isAddServerOpen, setIsAddServerOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<MinecraftServer | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<ConnectedPlayer | null>(null);
  const [inspectingPlayer, setInspectingPlayer] = useState(false);
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);

  // Destructive Confirmation
  const [destructivePrompt, setDestructivePrompt] = useState<{
    check: DestructiveCommandCheck;
    command: string;
    onConfirmAction?: () => void;
  } | null>(null);

  // Refreshing indicator per server
  const [refreshingServers, setRefreshingServers] = useState<Record<string, boolean>>({});
  const [lastExecutedCommand, setLastExecutedCommand] = useState<{
    serverId: string;
    command: string;
    ts: number;
  } | null>(null);
  const [lastInspectedPlayer, setLastInspectedPlayer] = useState<{
    serverId: string;
    player: Partial<ConnectedPlayer> & { username: string };
    ts: number;
  } | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const inspectRequestIdRef = useRef(0);

  const backStateRef = useRef({
    isVaultLocked: false,
    hasModal: false,
    isSettingsOpen: false,
    hasSelectedServer: false,
    closeTopModal: () => {},
    closeSettings: () => {},
    exitServerView: () => {},
  });

  backStateRef.current = {
    isVaultLocked,
    hasModal: Boolean(
      destructivePrompt ||
        selectedPlayer ||
        isBroadcastOpen ||
        isAddServerOpen ||
        editingServer ||
        isVaultModalOpen
    ),
    isSettingsOpen: activePage === 'settings',
    hasSelectedServer: Boolean(selectedServer),
    closeTopModal: () => {
      if (destructivePrompt) {
        setDestructivePrompt(null);
      } else if (selectedPlayer) {
        setSelectedPlayer(null);
      } else if (isBroadcastOpen) {
        setIsBroadcastOpen(false);
      } else if (isAddServerOpen || editingServer) {
        setIsAddServerOpen(false);
        setEditingServer(null);
      } else if (isVaultModalOpen) {
        setIsVaultModalOpen(false);
      }
    },
    closeSettings: () => {
      setActivePage('servers');
    },
    exitServerView: () => {
      setSelectedServer(null);
      setSelectedServerTab('overview');
    },
  };

  useEffect(() => {
    const win = window as Window & { __mineadminHandleBack?: () => boolean };
    win.__mineadminHandleBack = () => {
      const state = backStateRef.current;
      if (state.isVaultLocked) return false;
      if (state.hasModal) {
        state.closeTopModal();
        return true;
      }
      if (state.isSettingsOpen) {
        state.closeSettings();
        return true;
      }
      if (state.hasSelectedServer) {
        state.exitServerView();
        return true;
      }
      return false;
    };
    return () => {
      delete win.__mineadminHandleBack;
    };
  }, []);

  useEffect(() => {
    setResolvedTheme(applyAppTheme(themePreference));

    if (themePreference !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = () => {
      setResolvedTheme(applyAppTheme('system'));
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemThemeChange);
      return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
    }

    mediaQuery.addListener(handleSystemThemeChange);
    return () => mediaQuery.removeListener(handleSystemThemeChange);
  }, [themePreference]);

  // Load servers purely from encrypted on-device storage & resolve active routes on native Android
  useEffect(() => {
    const loaded = loadServers();
    setServers(loaded);
    if (!isVaultLocked && isNativeAndroid()) {
      loaded.forEach((srv) => {
        if (!srv.isSandbox) {
          handlePingServer(srv);
        }
      });
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !isVaultLocked && isNativeAndroid()) {
        loadServers().forEach((srv) => {
          if (!srv.isSandbox) {
            handlePingServer(srv);
          }
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isVaultLocked]);

  const showFeedback = (msg: string) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setActionFeedback(msg);
    feedbackTimerRef.current = window.setTimeout(() => {
      setActionFeedback(null);
      feedbackTimerRef.current = null;
    }, 3200);
  };

  const updateServerRoute = (serverId: string, resolvedHost: string, activeRoute?: NetworkRoute) => {
    setServers((prevServers) =>
      prevServers.map((s) =>
        s.id === serverId ? { ...s, activeHost: resolvedHost, activeRoute } : s
      )
    );
    setSelectedServer((prev) =>
      prev && prev.id === serverId ? { ...prev, activeHost: resolvedHost, activeRoute } : prev
    );
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const valid = await verifyMasterPin(pinInput.trim());
    if (valid) {
      setIsVaultLocked(false);
      setPinInput('');
    } else {
      setPinError('Incorrect Master PIN. Try again.');
    }
  };

  const handleBiometricUnlock = async () => {
    if (isBiometricPrompting) return;
    setPinError(null);
    setIsBiometricPrompting(true);
    try {
      const res = await promptBiometricUnlock({
        title: 'Unlock MineAdmin Vault',
        subtitle: 'Verify your fingerprint or face to access saved servers',
        negativeButtonText: 'Use Master PIN',
      });
      if (res.authenticated) {
        setIsVaultLocked(false);
        setPinInput('');
        setPinError(null);
      } else if (!res.cancelled && res.error) {
        setPinError(res.error);
      }
    } finally {
      setIsBiometricPrompting(false);
    }
  };

  useEffect(() => {
    if (!isVaultLocked) {
      biometricAutoPromptedRef.current = false;
      return;
    }

    let cancelled = false;
    const syncBiometricsAndPrompt = async () => {
      const enabled = isBiometricUnlockEnabled();
      setBiometricEnabled(enabled);
      const avail = await getBiometricAvailability();
      if (cancelled) return;
      setBiometricAvailable(avail.available);

      if (enabled && avail.available && !biometricAutoPromptedRef.current) {
        biometricAutoPromptedRef.current = true;
        handleBiometricUnlock();
      }
    };
    syncBiometricsAndPrompt();

    return () => {
      cancelled = true;
    };
  }, [isVaultLocked]);

  // Ping a server (concurrently races privateHost + host on native Android)
  const handlePingServer = async (server: MinecraftServer) => {
    setRefreshingServers((prev) => ({ ...prev, [server.id]: true }));
    try {
      const data = await safePostApi<any>('/api/minecraft/ping', {
        host: server.host,
        privateHost: server.privateHost,
        port: server.port,
        isSandbox: server.isSandbox,
        serverId: server.id,
      });

      if (data) {
        setServers((prevServers) => {
          const updatedServers = prevServers.map((s) => {
            if (s.id === server.id) {
              return {
                ...s,
                activeHost: data.resolvedHost || s.activeHost,
                activeRoute: data.activeRoute || s.activeRoute,
                cachedStatus: {
                  ...s.cachedStatus,
                  ...data,
                },
                lastChecked: new Date().toISOString(),
              };
            }
            return s;
          });

          saveServers(updatedServers);
          return updatedServers;
        });

        setSelectedServer((prev) =>
          prev && prev.id === server.id
            ? {
                ...prev,
                activeHost: data.resolvedHost || prev.activeHost,
                activeRoute: data.activeRoute || prev.activeRoute,
                cachedStatus: {
                  ...prev.cachedStatus,
                  ...data,
                },
              }
            : prev
        );
      }
    } catch (err) {
      console.error('Failed to ping server', err);
    } finally {
      setRefreshingServers((prev) => ({ ...prev, [server.id]: false }));
    }
  };

  // One-time player telemetry inspection via /data get entity (triggered on drilldown or manual modal refresh)
  const handleInspectPlayer = async (player: ConnectedPlayer, server: MinecraftServer) => {
    const reqId = ++inspectRequestIdRef.current;

    if (!server.isSandbox && !server.rconPassword) {
      setInspectingPlayer(false);
      return;
    }

    setInspectingPlayer(true);
    try {
      let effectivePassword = server.rconPassword || '';
      if (isEncryptedSecret(effectivePassword)) {
        effectivePassword = await decryptSecret(effectivePassword);
      }

      if (!server.isSandbox && !effectivePassword) {
        return;
      }

      const data = await safePostApi<any>('/api/minecraft/inspect-player', {
        serverId: server.id,
        host: server.host,
        privateHost: server.privateHost,
        gamePort: server.port,
        port: server.rconPort,
        password: effectivePassword,
        username: player.username,
        isSandbox: server.isSandbox,
      });

      if (reqId !== inspectRequestIdRef.current) return;

      if (data?.resolvedHost) {
        updateServerRoute(server.id, data.resolvedHost, data.activeRoute);
      }

      if (data?.success && data.player && typeof data.player === 'object') {
        const inspected = data.player as Partial<ConnectedPlayer>;
        const updates: Partial<ConnectedPlayer> = {};
        if (inspected.gamemode !== undefined) updates.gamemode = inspected.gamemode;
        if (inspected.coordinates !== undefined) updates.coordinates = inspected.coordinates;
        if (inspected.dimension !== undefined) updates.dimension = inspected.dimension;
        if (inspected.health !== undefined) updates.health = inspected.health;
        if (inspected.food !== undefined) updates.food = inspected.food;
        if (inspected.ping !== undefined) updates.ping = inspected.ping;
        if (inspected.isOp !== undefined) updates.isOp = inspected.isOp;

        if (Object.keys(updates).length > 0) {
          setSelectedPlayer((prev) =>
            prev && prev.username.toLowerCase() === player.username.toLowerCase()
              ? { ...prev, ...updates }
              : prev
          );
          setLastInspectedPlayer({
            serverId: server.id,
            player: { username: player.username, ...updates },
            ts: Date.now(),
          });
        }
      }
    } catch (err) {
      console.error('Failed to inspect player via RCON', err);
    } finally {
      if (reqId === inspectRequestIdRef.current) {
        setInspectingPlayer(false);
      }
    }
  };

  const inspectedPlayerName = selectedPlayer?.username;
  const inspectedServerId = selectedServer?.id;

  useEffect(() => {
    if (!inspectedPlayerName || !inspectedServerId || !selectedPlayer || !selectedServer) {
      inspectRequestIdRef.current += 1;
      setInspectingPlayer(false);
      return;
    }
    handleInspectPlayer(selectedPlayer, selectedServer);
  }, [inspectedPlayerName, inspectedServerId]);

  // Execute RCON Command
  const handleExecuteCommand = async (command: string): Promise<string | void> => {
    if (!selectedServer) return;

    try {
      let effectivePassword = selectedServer.rconPassword || '';
      if (isEncryptedSecret(effectivePassword)) {
        effectivePassword = await decryptSecret(effectivePassword);
      }

      const data = await safePostApi<any>('/api/minecraft/rcon', {
        host: selectedServer.host,
        privateHost: selectedServer.privateHost,
        gamePort: selectedServer.port,
        port: selectedServer.rconPort,
        password: effectivePassword,
        command,
        isSandbox: selectedServer.isSandbox,
        serverId: selectedServer.id,
      });

      if (data?.resolvedHost) {
        updateServerRoute(selectedServer.id, data.resolvedHost, data.activeRoute);
      }

      if (data && data.success) {
        const cleanCmd = command.trim().replace(/^\/+/, '');
        const effectiveCleanCmd = cleanCmd.replace(/^execute\b.*?\brun\s+/i, '');
        const gmMatch = effectiveCleanCmd.match(/^gamemode\s+(survival|creative|adventure|spectator)\s+(\S+)/i);
        const opMatch = effectiveCleanCmd.match(/^(op|deop)\s+(\S+)/i);
        const effMatch = effectiveCleanCmd.match(/^effect\s+give\s+(\S+)\s+(\S+)/i);
        const tpMatch = effectiveCleanCmd.match(/^tp\s+(\S+)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/i);

        let optimisticTarget: string | null = null;
        let optimisticPatch: Partial<ConnectedPlayer> | null = null;
        if (gmMatch) {
          optimisticTarget = gmMatch[2];
          optimisticPatch = { gamemode: gmMatch[1].toLowerCase() as ConnectedPlayer['gamemode'] };
        } else if (opMatch) {
          optimisticTarget = opMatch[2];
          optimisticPatch = { isOp: opMatch[1].toLowerCase() === 'op' };
        } else if (effMatch) {
          const eff = effMatch[2].toLowerCase();
          if (eff.includes('instant_health') || eff.includes('saturation')) {
            optimisticTarget = effMatch[1];
            optimisticPatch = {
              ...(eff.includes('instant_health') ? { health: 20 } : {}),
              ...(eff.includes('saturation') ? { food: 20 } : {}),
            };
          }
        } else if (tpMatch) {
          optimisticTarget = tpMatch[1];
          optimisticPatch = {
            coordinates: {
              x: Math.round(Number(tpMatch[2])),
              y: Math.round(Number(tpMatch[3])),
              z: Math.round(Number(tpMatch[4])),
            },
          };
        }

        if (optimisticTarget && optimisticPatch) {
          const targetLower = optimisticTarget.toLowerCase();
          const patch = optimisticPatch;
          setSelectedPlayer((prev) =>
            prev && prev.username.toLowerCase() === targetLower
              ? { ...prev, ...patch }
              : prev
          );
          setLastInspectedPlayer({
            serverId: selectedServer.id,
            player: { username: optimisticTarget, ...patch },
            ts: Date.now(),
          });
        }

        setLastExecutedCommand({ serverId: selectedServer.id, command, ts: Date.now() });
        showFeedback(`Command executed: ${command}`);
        return data.response;
      } else {
        showFeedback(`Error: ${data?.error || 'Execution failed'}`);
      }
    } catch (err: any) {
      showFeedback(`Failed to reach server: ${err.message}`);
    }
  };

  // Safety Interceptor: checks if command is destructive before dispatching
  const handleTriggerDestructiveCommand = (command: string) => {
    if (!destructiveGuardEnabled) {
      handleExecuteCommand(command);
      return;
    }
    const check = checkDestructiveCommand(command);
    if (check.isDestructive) {
      setDestructivePrompt({ check, command });
    } else {
      handleExecuteCommand(command);
    }
  };

  const handleConfirmDestructive = () => {
    if (!destructivePrompt) return;
    const { command, onConfirmAction } = destructivePrompt;
    setDestructivePrompt(null);
    if (onConfirmAction) {
      onConfirmAction();
    } else {
      handleExecuteCommand(command);
    }
  };

  const handleChangeTheme = (nextTheme: AppThemePreference) => {
    setThemePreference(nextTheme);
    saveThemePreference(nextTheme);
    setResolvedTheme(applyAppTheme(nextTheme));
  };

  const handleToggleSandbox = () => {
    const next = !hideSandbox;
    setHideSandbox(next);
    saveHideSandbox(next);
    showFeedback(next ? 'Sandbox hidden from view' : 'Sandbox visible');
  };

  const handleToggleDestructiveGuard = () => {
    if (!destructiveGuardEnabled) {
      setDestructiveGuardEnabled(true);
      saveDestructiveGuardEnabled(true);
      showFeedback('Destructive command protection enabled');
      return;
    }

    setDestructivePrompt({
      command: 'Global Setting: Disable Destructive Command Protection',
      check: {
        isDestructive: true,
        title: 'Disable Safety Guard',
        warning:
          'Disabling destructive command protection removes confirmation prompts before executing /stop, /restart, /op, /ban, /kick, /clear, and /whitelist off.',
        impactLevel: 'CRITICAL',
        requireDoubleConfirm: true,
        targetLabel: 'Target Setting Change:',
        secondConfirmTitle: 'Second Confirmation — Disable Safety Guard',
        secondConfirmWarning:
          'Are you completely sure you want to disable destructive command confirmations across all servers? High-risk commands will execute immediately on tap.',
        secondConfirmButtonLabel: 'Yes, Disable Guard (2/2)',
      },
      onConfirmAction: () => {
        setDestructiveGuardEnabled(false);
        saveDestructiveGuardEnabled(false);
        showFeedback('Destructive command protection disabled');
      },
    });
  };

  // Save / Update Server (silent metadata updates avoid triggering re-ping/toast noise)
  const handleUpdateServerMetadata = (server: MinecraftServer) => {
    setServers((prevServers) => {
      const updated = prevServers.map((s) => (s.id === server.id ? server : s));
      saveServers(updated);
      return updated;
    });
    if (selectedServer?.id === server.id) {
      setSelectedServer(server);
    }
  };

  const handleSaveServer = (server: MinecraftServer) => {
    setServers((prevServers) => {
      const exists = prevServers.some((s) => s.id === server.id);
      const updated = exists
        ? prevServers.map((s) => (s.id === server.id ? server : s))
        : [...prevServers, server];
      saveServers(updated);
      return updated;
    });

    if (selectedServer?.id === server.id) {
      setSelectedServer(server);
    }
    handlePingServer(server);
    showFeedback(`Saved server "${server.name}"`);
  };

  const handleDeleteServer = (serverId: string) => {
    clearSessionHost(serverId);
    setServers((prevServers) => {
      const updated = prevServers.filter((s) => s.id !== serverId);
      saveServers(updated);
      return updated;
    });

    if (selectedServer?.id === serverId) {
      setSelectedServer(null);
    }
    showFeedback('Server removed');
  };

  // Export & Import
  const handleExportConfig = async () => {
    const jsonContent = JSON.stringify(servers, null, 2);

    if (isNativeAndroid()) {
      try {
        const res = await exportConfigNative('mineadmin_servers.json', jsonContent);
        if (res?.saved) {
          showFeedback('Configuration exported successfully');
        } else if (!res?.cancelled) {
          showFeedback(`Error: ${res?.error || 'Failed to export configuration'}`);
        }
      } catch (err: any) {
        showFeedback(`Error: ${err?.message || 'Failed to export configuration'}`);
      }
      return;
    }

    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', url);
    downloadAnchor.setAttribute('download', 'mineadmin_servers.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    URL.revokeObjectURL(url);
    showFeedback('Configuration exported successfully');
  };

  const handleImportConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          setServers(parsed);
          saveServers(parsed);
          showFeedback('Configuration imported successfully');
        } else {
          showFeedback('Error: Invalid server configuration format');
        }
      } catch (err) {
        showFeedback('Failed to parse imported file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Master PIN & Biometric Lock Screen Overlay
  if (isVaultLocked) {
    return (
      <div className="min-h-[100dvh] bg-th-canvas text-th-ink-2 flex items-center justify-center p-5 font-sans">
        <div className="w-full max-w-sm bg-th-surface border border-th-border rounded-3xl p-6 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-th-accent-tint border border-th-accent-border flex items-center justify-center text-th-accent-text">
              <KeyRound className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-th-ink">MineAdmin Vault Locked</h1>
            <p className="text-xs text-th-ink-subtle">
              {biometricEnabled && biometricAvailable
                ? 'Enter your Master PIN or use device biometrics to unlock your encrypted RCON server credentials.'
                : 'Enter your Master PIN to unlock your encrypted RCON server credentials.'}
            </p>
          </div>

          <form onSubmit={handleUnlockVault} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter Master PIN"
              maxLength={8}
              autoFocus
              className="w-full bg-th-inset border border-th-border rounded-xl px-4 py-3 text-center text-base font-mono tracking-widest text-th-ink placeholder:text-th-ink-dim focus:outline-none focus:border-th-accent-btn-border"
              required
            />

            {pinError && (
              <div className="p-2.5 rounded-xl bg-th-danger-tint border border-th-danger-border text-th-danger-soft text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-th-danger-text" />
                <span>{pinError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 px-4 bg-th-accent-btn hover:bg-th-accent-btn-hover text-white rounded-xl text-sm font-semibold transition-all active:scale-[0.98] shadow-lg shadow-th-accent-shadow"
            >
              Unlock Vault
            </button>
          </form>

          {biometricEnabled && biometricAvailable && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-th-border" />
                <span className="text-[11px] uppercase tracking-wider text-th-ink-dim font-semibold">or</span>
                <div className="h-px flex-1 bg-th-border" />
              </div>

              <button
                type="button"
                onClick={handleBiometricUnlock}
                disabled={isBiometricPrompting}
                className="w-full py-3 px-4 bg-th-elevated hover:bg-th-hover border border-th-border-strong text-th-accent-soft rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                <Fingerprint className="w-4 h-4 text-th-accent-text shrink-0" />
                <span>{isBiometricPrompting ? 'Waiting for Biometrics...' : 'Unlock with Biometrics'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-th-canvas text-th-ink-2 flex flex-col font-sans overflow-hidden selection:bg-th-accent-tint selection:text-th-accent-soft">
      {/* Top Bar Navigation */}
      <Navbar
        selectedServer={selectedServer}
        isSettingsOpen={activePage === 'settings'}
        onSelectServer={(s) => {
          setSelectedServer(s);
          setActivePage('servers');
          if (!s) setSelectedServerTab('overview');
        }}
        onOpenSettings={() => setActivePage('settings')}
        onCloseSettings={() => setActivePage('servers')}
        onOpenAddServer={() => setIsAddServerOpen(true)}
        onOpenVaultModal={() => setIsVaultModalOpen(true)}
        hasPinConfigured={hasPinConfigured}
        onLockVault={() => setIsVaultLocked(true)}
      />

      {/* Floating Action Feedback Toast (Top Center) */}
      {actionFeedback && (() => {
        const isErrorMsg = actionFeedback.startsWith('Error:') || actionFeedback.startsWith('Failed');
        return (
          <div
            className="fixed left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md flex justify-center pointer-events-none animate-fade-in"
            style={{ top: 'calc(max(0.75rem, env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px)) + 0.25rem)' }}
          >
            <div
              className={`backdrop-blur-md px-5 py-3 rounded-2xl shadow-2xl shadow-black/40 text-sm font-mono flex items-center justify-center gap-2.5 text-center border ${
                isErrorMsg
                  ? 'bg-th-surface border-th-danger-border text-th-danger-soft'
                  : 'bg-th-surface border-th-accent-border text-th-accent-soft'
              }`}
            >
              {isErrorMsg ? (
                <AlertCircle className="w-4 h-4 text-th-danger-text shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-th-accent-text shrink-0" />
              )}
              <span className="break-words">{actionFeedback}</span>
            </div>
          </div>
        );
      })()}

      {/* Main View Router */}
      <main className="flex-1 min-h-0 w-full flex flex-col overflow-y-auto">
        {activePage === 'settings' ? (
          /* Global Settings View */
          <SettingsView
            themePreference={themePreference}
            resolvedTheme={resolvedTheme}
            onChangeTheme={handleChangeTheme}
            hasSandboxServer={servers.some((s) => s.isSandbox)}
            hideSandbox={hideSandbox}
            onToggleSandbox={handleToggleSandbox}
            destructiveGuardEnabled={destructiveGuardEnabled}
            onToggleDestructiveGuard={handleToggleDestructiveGuard}
            onExportConfig={handleExportConfig}
            onImportConfig={handleImportConfig}
            onOpenVaultModal={() => setIsVaultModalOpen(true)}
          />
        ) : selectedServer ? (
          /* Drill-Down Server Management Screen */
          <ServerDetailView
            server={selectedServer}
            defaultTab={selectedServerTab}
            onTabChange={setSelectedServerTab}
            onExecuteCommand={handleExecuteCommand}
            onTriggerDestructiveCommand={handleTriggerDestructiveCommand}
            onSelectPlayer={(p) => setSelectedPlayer(p)}
            onOpenBroadcast={() => setIsBroadcastOpen(true)}
            onRefresh={() => handlePingServer(selectedServer)}
            onUpdateServer={handleSaveServer}
            onUpdateServerMetadata={handleUpdateServerMetadata}
            onRouteResolved={updateServerRoute}
            destructiveGuardEnabled={destructiveGuardEnabled}
            lastExecutedCommand={lastExecutedCommand}
            lastInspectedPlayer={lastInspectedPlayer}
            isRefreshing={refreshingServers[selectedServer.id]}
          />
        ) : (
          /* Multi-Server Overview Dashboard */
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 space-y-6">

            {/* Dashboard Hero Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-th-border-soft">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-th-ink">
                  Managed Minecraft Servers
                </h1>
                <p className="text-xs sm:text-sm text-th-ink-subtle mt-1">
                  Monitor network health, execute remote RCON console commands, and moderate online players on the go.
                </p>
              </div>

              {/* Utility Tools: Refresh All */}
              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                <button
                  onClick={() => servers.forEach(handlePingServer)}
                  className="py-2 px-3 rounded-xl bg-th-surface hover:bg-th-elevated border border-th-border text-xs font-semibold text-th-ink-muted hover:text-th-ink flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  title="Ping all servers"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh All</span>
                </button>
              </div>
            </div>

            {/* Server Grid */}
            {(() => {
              const visibleServers = hideSandbox ? servers.filter((s) => !s.isSandbox) : servers;

              if (visibleServers.length === 0) {
                if (servers.length > 0 && hideSandbox) {
                  return (
                    <div className="bg-th-surface-card border border-th-border rounded-3xl p-10 text-center space-y-4 max-w-lg mx-auto my-12">
                      <div className="w-14 h-14 bg-th-elevated border border-th-border-strong text-th-ink-subtle rounded-2xl flex items-center justify-center mx-auto">
                        <EyeOff className="w-7 h-7" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-th-ink">Sandbox Server Hidden</h3>
                        <p className="text-xs text-th-ink-subtle mt-1 leading-relaxed">
                          The Sandbox Demo tile is hidden in Settings and you haven't added any live servers yet.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-3 pt-2">
                        <button
                          onClick={handleToggleSandbox}
                          className="py-2.5 px-4 bg-th-elevated hover:bg-th-hover border border-th-border-strong text-th-ink rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-all active:scale-[0.98]"
                        >
                          <Eye className="w-4 h-4 text-th-accent-text" />
                          <span>Show Sandbox</span>
                        </button>
                        <button
                          onClick={() => setIsAddServerOpen(true)}
                          className="py-2.5 px-4 bg-th-accent-btn hover:bg-th-accent-btn-hover text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-lg shadow-th-accent-shadow transition-all active:scale-[0.98]"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Live Server</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="bg-th-surface-card border border-th-border rounded-3xl p-10 text-center space-y-4 max-w-lg mx-auto my-12">
                    <div className="w-14 h-14 bg-th-accent-tint border border-th-accent-border text-th-accent-text rounded-2xl flex items-center justify-center mx-auto">
                      <Server className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-th-ink">No Servers Added Yet</h3>
                      <p className="text-xs text-th-ink-subtle mt-1 leading-relaxed">
                        Add your live Spigot/Paper server or launch the interactive Sandbox Demo to start administering right away.
                      </p>
                    </div>
                    <button
                      onClick={() => setIsAddServerOpen(true)}
                      className="py-2.5 px-5 bg-th-accent-btn hover:bg-th-accent-btn-hover text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-lg shadow-th-accent-shadow transition-all active:scale-[0.98]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add First Server</span>
                    </button>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {visibleServers.map((server) => (
                    <ServerCard
                      key={server.id}
                      server={server}
                      onSelect={(s, tab) => {
                        setSelectedServer(s);
                        setActivePage('servers');
                        setSelectedServerTab(tab || 'overview');
                      }}
                      onRefresh={handlePingServer}
                      onEdit={(s) => setEditingServer(s)}
                      onDelete={handleDeleteServer}
                      onHideSandbox={handleToggleSandbox}
                      isRefreshing={refreshingServers[server.id]}
                    />
                  ))}
                </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* Modals & Dialogs */}
      {selectedPlayer && (
        <PlayerActionModal
          player={selectedPlayer}
          worldSpawn={selectedServer?.worldSpawn || selectedServer?.cachedStatus?.worldSpawn}
          onClose={() => setSelectedPlayer(null)}
          onRefresh={() => {
            if (selectedPlayer && selectedServer) {
              handleInspectPlayer(selectedPlayer, selectedServer);
            }
          }}
          isRefreshing={inspectingPlayer}
          onExecuteCommand={(cmd) => {
            handleTriggerDestructiveCommand(cmd);
          }}
        />
      )}

      {destructivePrompt && (
        <DestructiveConfirmModal
          check={destructivePrompt.check}
          command={destructivePrompt.command}
          onConfirm={handleConfirmDestructive}
          onCancel={() => setDestructivePrompt(null)}
        />
      )}

      {(isAddServerOpen || editingServer) && (
        <ServerModal
          initialServer={editingServer}
          onClose={() => {
            setIsAddServerOpen(false);
            setEditingServer(null);
          }}
          onSave={handleSaveServer}
        />
      )}

      {isBroadcastOpen && (
        <BroadcastModal
          onClose={() => setIsBroadcastOpen(false)}
          onSendBroadcast={handleExecuteCommand}
        />
      )}

      {isVaultModalOpen && (
        <VaultSecurityModal
          onClose={() => setIsVaultModalOpen(false)}
          servers={servers}
          onPinUpdated={() => {
            setHasPinConfigured(hasMasterPin());
            setBiometricEnabled(isBiometricUnlockEnabled());
          }}
          onLockVault={() => setIsVaultLocked(true)}
        />
      )}

      {/* Mobile Android Bottom Navigation Dock (flex shrink-0 so it never overlaps console input) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden shrink-0 z-40 bg-th-chrome border-t border-th-border-soft backdrop-blur-lg px-2 pt-1.5 flex items-center justify-around shadow-2xl"
        style={{ paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))' }}
      >
        <button
          onClick={() => {
            setSelectedServer(null);
            setActivePage('servers');
            setSelectedServerTab('overview');
          }}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 px-2.5 rounded-xl text-[10px] font-medium transition-colors whitespace-nowrap ${
            selectedServer === null && activePage === 'servers'
              ? 'text-th-accent-text font-bold'
              : 'text-th-ink-subtle hover:text-th-ink'
          }`}
        >
          <Server className="w-4 h-4 shrink-0" />
          <span>Servers</span>
        </button>

        {selectedServer && activePage === 'servers' && (
          <>
            <button
              onClick={() => setSelectedServerTab('console')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 px-2.5 rounded-xl text-[10px] font-medium transition-colors whitespace-nowrap ${
                selectedServerTab === 'console' ? 'text-th-accent-text font-bold' : 'text-th-ink-subtle hover:text-th-ink'
              }`}
            >
              <Terminal className="w-4 h-4 shrink-0" />
              <span>Console</span>
            </button>
            <button
              onClick={() => setSelectedServerTab('players')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 px-2.5 rounded-xl text-[10px] font-medium transition-colors whitespace-nowrap ${
                selectedServerTab === 'players' ? 'text-th-accent-text font-bold' : 'text-th-ink-subtle hover:text-th-ink'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Players</span>
            </button>
          </>
        )}

        <button
          onClick={() => setIsVaultModalOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 px-2.5 rounded-xl text-[10px] font-medium text-th-ink-subtle hover:text-th-accent-text transition-colors whitespace-nowrap"
        >
          <ShieldCheck className="w-4 h-4 text-th-accent-text shrink-0" />
          <span>Vault</span>
        </button>

        <button
          onClick={() => setActivePage('settings')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-1 py-1 px-2.5 rounded-xl text-[10px] font-medium transition-colors whitespace-nowrap ${
            activePage === 'settings'
              ? 'text-th-accent-text font-bold'
              : 'text-th-ink-subtle hover:text-th-ink'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}

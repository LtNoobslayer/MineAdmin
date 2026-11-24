import React, { useState, useEffect, useRef } from 'react';
import {
  Server,
  Plus,
  RefreshCw,
  Terminal,
  ShieldCheck,
  Check,
  Download,
  Upload,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Users,
  Cpu,
  KeyRound,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { MinecraftServer, ConnectedPlayer, DestructiveCommandCheck, NetworkRoute } from './types/minecraft';
import {
  loadServers,
  saveServers,
  loadHideSandbox,
  saveHideSandbox,
} from './utils/storage';
import { checkDestructiveCommand } from './utils/destructiveGuard';
import {
  decryptSecret,
  isEncryptedSecret,
  hasMasterPin,
  verifyMasterPin,
} from './utils/cryptoVault';
import { safePostApi, isNativeAndroid, clearSessionHost, exportConfigNative } from './utils/apiClient';

import { Navbar } from './components/Navbar';
import { ServerCard } from './components/ServerCard';
import { ServerDetailView } from './components/ServerDetailView';
import { DestructiveConfirmModal } from './components/DestructiveConfirmModal';
import { PlayerActionModal } from './components/PlayerActionModal';
import { ServerModal } from './components/ServerModal';
import { BroadcastModal } from './components/BroadcastModal';
import { VaultSecurityModal } from './components/VaultSecurityModal';

export default function App() {
  const [servers, setServers] = useState<MinecraftServer[]>([]);
  const [selectedServer, setSelectedServer] = useState<MinecraftServer | null>(null);
  const [selectedServerTab, setSelectedServerTab] = useState<string>('overview');
  const [hideSandbox, setHideSandbox] = useState<boolean>(() => loadHideSandbox());

  // Master PIN Vault Lock State
  const [hasPinConfigured, setHasPinConfigured] = useState<boolean>(() => hasMasterPin());
  const [isVaultLocked, setIsVaultLocked] = useState<boolean>(() => hasMasterPin());
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Modals
  const [isVaultModalOpen, setIsVaultModalOpen] = useState(false);
  const [isAddServerOpen, setIsAddServerOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<MinecraftServer | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<ConnectedPlayer | null>(null);
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);

  // Destructive Confirmation
  const [destructivePrompt, setDestructivePrompt] = useState<{
    check: DestructiveCommandCheck;
    command: string;
  } | null>(null);

  // Refreshing indicator per server
  const [refreshingServers, setRefreshingServers] = useState<Record<string, boolean>>({});
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [showAppInfo, setShowAppInfo] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  const backStateRef = useRef({
    isVaultLocked: false,
    hasModal: false,
    hasSelectedServer: false,
    closeTopModal: () => {},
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
    const check = checkDestructiveCommand(command);
    if (check.isDestructive) {
      setDestructivePrompt({ check, command });
    } else {
      handleExecuteCommand(command);
    }
  };

  const handleConfirmDestructive = () => {
    if (!destructivePrompt) return;
    const cmd = destructivePrompt.command;
    setDestructivePrompt(null);
    handleExecuteCommand(cmd);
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

  // Master PIN Lock Screen Overlay
  if (isVaultLocked) {
    return (
      <div className="min-h-[100dvh] bg-[#090d10] text-slate-100 flex items-center justify-center p-5 font-sans">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <KeyRound className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-white">MineAdmin Vault Locked</h1>
            <p className="text-xs text-slate-400">
              Enter your Master PIN to unlock your encrypted RCON server credentials.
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
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-center text-base font-mono tracking-widest text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              required
            />

            {pinError && (
              <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-800/60 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{pinError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold transition-all active:scale-[0.98] shadow-lg shadow-emerald-950"
            >
              Unlock Vault
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-[#090d10] text-slate-100 flex flex-col font-sans overflow-hidden selection:bg-emerald-500/30 selection:text-emerald-300">
      {/* Top Bar Navigation */}
      <Navbar
        selectedServer={selectedServer}
        onSelectServer={(s) => {
          setSelectedServer(s);
          if (!s) setSelectedServerTab('overview');
        }}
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
              className={`backdrop-blur-md px-5 py-3 rounded-2xl shadow-2xl shadow-black/70 text-sm font-mono flex items-center justify-center gap-2.5 text-center border ${
                isErrorMsg
                  ? 'bg-red-950/95 border-red-500/60 text-red-200'
                  : 'bg-slate-900/95 border-emerald-500/50 text-emerald-200'
              }`}
            >
              {isErrorMsg ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="break-words">{actionFeedback}</span>
            </div>
          </div>
        );
      })()}

      {/* Main View Router */}
      <main
        className={`flex-1 min-h-0 w-full flex flex-col ${
          selectedServer && selectedServerTab === 'console' ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        {selectedServer ? (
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
            isRefreshing={refreshingServers[selectedServer.id]}
          />
        ) : (
          /* Multi-Server Overview Dashboard */
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 space-y-6">

            {/* Dashboard Hero Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Managed Minecraft Servers
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Monitor network health, execute remote RCON console commands, and moderate online players on the go.
                </p>
              </div>

              {/* Utility Tools: Sandbox Toggle, Import/Export & Refresh All */}
              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                {servers.some((s) => s.isSandbox) && (
                  <button
                    onClick={() => {
                      const next = !hideSandbox;
                      setHideSandbox(next);
                      saveHideSandbox(next);
                      showFeedback(next ? 'Sandbox hidden from view' : 'Sandbox visible');
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      hideSandbox
                        ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                        : 'bg-emerald-950/40 hover:bg-emerald-900/60 border-emerald-800/60 text-emerald-300'
                    }`}
                    title={hideSandbox ? 'Show Sandbox Demo Server' : 'Hide Sandbox Demo Server'}
                    aria-label="Toggle Sandbox visibility"
                  >
                    {hideSandbox ? <EyeOff className="w-3.5 h-3.5 text-slate-400" /> : <Eye className="w-3.5 h-3.5 text-emerald-400" />}
                    <span>{hideSandbox ? 'Sandbox: Hidden' : 'Sandbox: Visible'}</span>
                  </button>
                )}

                <button
                  onClick={() => servers.forEach(handlePingServer)}
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition-colors"
                  title="Ping all servers"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh All</span>
                </button>

                <button
                  onClick={handleExportConfig}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors"
                  title="Export server configuration JSON"
                  aria-label="Export servers"
                >
                  <Download className="w-4 h-4" />
                </button>

                <label
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  title="Import server configuration JSON"
                >
                  <Upload className="w-4 h-4" />
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportConfig}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Server Grid */}
            {(() => {
              const visibleServers = hideSandbox ? servers.filter((s) => !s.isSandbox) : servers;

              if (visibleServers.length === 0) {
                if (servers.length > 0 && hideSandbox) {
                  return (
                    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-10 text-center space-y-4 max-w-lg mx-auto my-12">
                      <div className="w-14 h-14 bg-slate-800/80 border border-slate-700/60 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
                        <EyeOff className="w-7 h-7" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-white">Sandbox Server Hidden</h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          The Sandbox Demo tile is hidden and you haven't added any live servers yet.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-3 pt-2">
                        <button
                          onClick={() => {
                            setHideSandbox(false);
                            saveHideSandbox(false);
                            showFeedback('Sandbox visible');
                          }}
                          className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-all active:scale-[0.98]"
                        >
                          <Eye className="w-4 h-4 text-emerald-400" />
                          <span>Show Sandbox</span>
                        </button>
                        <button
                          onClick={() => setIsAddServerOpen(true)}
                          className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-lg shadow-emerald-950 transition-all active:scale-[0.98]"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Live Server</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-10 text-center space-y-4 max-w-lg mx-auto my-12">
                    <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto">
                      <Server className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">No Servers Added Yet</h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        Add your live Spigot/Paper server or launch the interactive Sandbox Demo to start administering right away.
                      </p>
                    </div>
                    <button
                      onClick={() => setIsAddServerOpen(true)}
                      className="py-2.5 px-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-lg shadow-emerald-950 transition-all active:scale-[0.98]"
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
                        setSelectedServerTab(tab || 'overview');
                      }}
                      onRefresh={handlePingServer}
                      onEdit={(s) => setEditingServer(s)}
                      onDelete={handleDeleteServer}
                      isRefreshing={refreshingServers[server.id]}
                    />
                  ))}
                </div>
              );
            })()}

            {/* Admin Guidance / Safety Guard Banner & App Info Drawer */}
            <div className="mt-8 space-y-3">
              <div className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    <strong className="text-slate-200">Destructive Command Safety Active:</strong> High-risk commands like <code className="text-emerald-400">/stop</code>, <code className="text-emerald-400">/op</code>, and <code className="text-emerald-400">/ban</code> require explicit two-step confirmation prompts before executing.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAppInfo((prev) => !prev)}
                  className="shrink-0 py-1.5 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors self-end sm:self-center"
                >
                  <Info className="w-3.5 h-3.5 text-cyan-400" />
                  <span>App Info</span>
                  {showAppInfo ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              </div>

              {showAppInfo && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in">
                  <div
                    onClick={() => setIsVaultModalOpen(true)}
                    className="p-3 bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/40 rounded-2xl flex items-center justify-between cursor-pointer transition-all group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 group-hover:scale-105 transition-transform">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>Hardware Crypto Vault</span>
                          <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/60 px-1.5 py-0.2 rounded border border-emerald-800/60">
                            AES-256
                          </span>
                        </h4>
                        <p className="text-[11px] text-slate-400">RCON secrets encrypted at rest on device</p>
                      </div>
                    </div>
                    <Lock className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                  </div>

                  <div className="p-3 bg-slate-900/70 border border-slate-800 rounded-2xl flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                      <Terminal className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>Native Android TCP RCON</span>
                        <span className="text-[10px] text-cyan-400 font-mono bg-cyan-950/60 px-1.5 py-0.2 rounded border border-cyan-800/60">
                          Direct
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-400">Raw SLP & Source RCON directly from device</p>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-900/70 border border-slate-800 rounded-2xl flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">100% Zero-Cloud Storage</h4>
                      <p className="text-[11px] text-slate-400">All configs, logs & keys stay on your phone</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals & Dialogs */}
      {destructivePrompt && (
        <DestructiveConfirmModal
          check={destructivePrompt.check}
          command={destructivePrompt.command}
          onConfirm={handleConfirmDestructive}
          onCancel={() => setDestructivePrompt(null)}
        />
      )}

      {selectedPlayer && (
        <PlayerActionModal
          player={selectedPlayer}
          worldSpawn={selectedServer?.worldSpawn || selectedServer?.cachedStatus?.worldSpawn}
          onClose={() => setSelectedPlayer(null)}
          onExecuteCommand={(cmd) => {
            handleTriggerDestructiveCommand(cmd);
            setSelectedPlayer(null);
          }}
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
          onPinUpdated={() => setHasPinConfigured(hasMasterPin())}
          onLockVault={() => setIsVaultLocked(true)}
        />
      )}

      {/* Mobile Android Bottom Navigation Dock (flex shrink-0 so it never overlaps console input) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden shrink-0 z-40 bg-slate-950/95 border-t border-slate-800/90 backdrop-blur-lg px-2 pt-1.5 flex items-center justify-around shadow-2xl"
        style={{ paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))' }}
      >
        <button
          onClick={() => {
            setSelectedServer(null);
            setSelectedServerTab('overview');
          }}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-medium transition-colors ${
            selectedServer === null ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Servers</span>
        </button>

        {selectedServer && (
          <>
            <button
              onClick={() => setSelectedServerTab('console')}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-medium transition-colors ${
                selectedServerTab === 'console' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-4 h-4" />
              <span>Console</span>
            </button>
            <button
              onClick={() => setSelectedServerTab('players')}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-medium transition-colors ${
                selectedServerTab === 'players' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Players</span>
            </button>
          </>
        )}

        <button
          onClick={() => setIsVaultModalOpen(true)}
          className="flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[10px] font-medium text-slate-400 hover:text-emerald-400 transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Vault</span>
        </button>
      </nav>
    </div>
  );
}

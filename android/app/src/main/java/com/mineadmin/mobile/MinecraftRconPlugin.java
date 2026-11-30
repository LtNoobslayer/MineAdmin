package com.mineadmin.mobile;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ConnectException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "MinecraftRcon")
public class MinecraftRconPlugin extends Plugin {

    private static final int CONNECT_TIMEOUT_MS = 4500;
    private static final int READ_TIMEOUT_MS = 4500;
    private static final int DRAIN_TIMEOUT_MS = 350;
    private static final int MAX_LOG_HISTORY = 150;
    private static final int PROTOCOL_VERSION = 767;

    private static final int RCON_TYPE_RESPONSE = 0;
    private static final int RCON_TYPE_COMMAND = 2;
    private static final int RCON_TYPE_AUTH_RESPONSE = 2;
    private static final int RCON_TYPE_AUTH = 3;

    private static final ExecutorService EXECUTOR = Executors.newCachedThreadPool();
    private static final ConcurrentHashMap<String, List<JSObject>> SERVER_LOGS = new ConcurrentHashMap<>();
    private static final ConcurrentHashMap<String, Boolean> WHITELIST_ENABLED_MAP = new ConcurrentHashMap<>();
    private static final AtomicInteger REQ_COUNTER = new AtomicInteger(10);
    private volatile String pendingExportContent = "";

    private static final Map<String, String> MC_COLOR_CODES = new HashMap<>();
    static {
        MC_COLOR_CODES.put("black", "§0");
        MC_COLOR_CODES.put("dark_blue", "§1");
        MC_COLOR_CODES.put("dark_green", "§2");
        MC_COLOR_CODES.put("dark_aqua", "§3");
        MC_COLOR_CODES.put("dark_red", "§4");
        MC_COLOR_CODES.put("dark_purple", "§5");
        MC_COLOR_CODES.put("gold", "§6");
        MC_COLOR_CODES.put("gray", "§7");
        MC_COLOR_CODES.put("dark_gray", "§8");
        MC_COLOR_CODES.put("blue", "§9");
        MC_COLOR_CODES.put("green", "§a");
        MC_COLOR_CODES.put("aqua", "§b");
        MC_COLOR_CODES.put("red", "§c");
        MC_COLOR_CODES.put("light_purple", "§d");
        MC_COLOR_CODES.put("yellow", "§e");
        MC_COLOR_CODES.put("white", "§f");
    }

    @PluginMethod
    public void pingServer(PluginCall call) {
        final String host = trimOrEmpty(call.getString("host"));
        final int port = clampPort(call.getInt("port", 25565), 25565);

        if (host.isEmpty()) {
            JSObject err = new JSObject();
            err.put("online", false);
            err.put("error", "Server host address is required.");
            call.resolve(err);
            return;
        }

        EXECUTOR.execute(() -> {
            JSObject result = performSlpPing(host, port);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void executeRcon(PluginCall call) {
        final String host = trimOrEmpty(call.getString("host"));
        final int port = clampPort(call.getInt("port", 25575), 25575);
        final String password = call.getString("password", "");
        final String rawCommand = trimOrEmpty(call.getString("command"));
        final String serverId = trimOrEmpty(call.getString("serverId"));

        if (host.isEmpty() || rawCommand.isEmpty()) {
            JSObject err = new JSObject();
            err.put("success", false);
            err.put("error", "Host and command are required.");
            call.resolve(err);
            return;
        }

        if (password == null || password.isEmpty()) {
            JSObject err = new JSObject();
            err.put("success", false);
            err.put("error", "RCON password is not configured for this server.");
            call.resolve(err);
            return;
        }

        final String logKey = serverId.isEmpty() ? (host + ":" + port) : serverId;
        final String cleanCmd = rawCommand.startsWith("/") ? rawCommand.substring(1).trim() : rawCommand;

        EXECUTOR.execute(() -> {
            appendLog(logKey, "COMMAND", cleanCmd.startsWith("?") ? cleanCmd : "/" + cleanCmd, "admin");

            try (RconSession session = new RconSession(host, port, password)) {
                String response = session.sendCommand(cleanCmd);
                String stripped = stripSectionCodes(response).trim();

                if (stripped.toLowerCase(Locale.ROOT).contains("whitelist is now turned on")
                        || stripped.toLowerCase(Locale.ROOT).contains("whitelist is already turned on")) {
                    WHITELIST_ENABLED_MAP.put(logKey, true);
                } else if (stripped.toLowerCase(Locale.ROOT).contains("whitelist is now turned off")
                        || stripped.toLowerCase(Locale.ROOT).contains("whitelist is already turned off")) {
                    WHITELIST_ENABLED_MAP.put(logKey, false);
                }

                String displayOutput = response != null ? response.trim() : "";
                if (displayOutput.isEmpty()) {
                    displayOutput = "Command executed (no output returned).";
                    appendLog(logKey, "INFO", displayOutput, "server");
                } else {
                    String[] lines = displayOutput.split("\\r?\\n");
                    for (String line : lines) {
                        String trimmedLine = line.trim();
                        if (!trimmedLine.isEmpty()) {
                            String level = detectLogLevel(trimmedLine);
                            appendLog(logKey, level, trimmedLine, "server");
                        }
                    }
                }

                JSObject res = new JSObject();
                res.put("success", true);
                res.put("response", displayOutput);
                res.put("logs", getLogsArray(logKey));
                call.resolve(res);
            } catch (Exception e) {
                String msg = friendlyNetworkError(e, host, port);
                boolean authFailed = msg.toLowerCase(Locale.ROOT).contains("authentication failed");
                appendLog(logKey, "ERROR", msg, "server");

                JSObject res = new JSObject();
                res.put("success", false);
                res.put("authFailed", authFailed);
                res.put("error", msg);
                res.put("logs", getLogsArray(logKey));
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void liveSync(PluginCall call) {
        final String serverId = trimOrEmpty(call.getString("serverId"));
        final String host = trimOrEmpty(call.getString("host"));
        final int gamePort = clampPort(call.getInt("port", 25565), 25565);
        final int rconPort = clampPort(call.getInt("rconPort", 25575), 25575);
        final String rconPassword = call.getString("rconPassword", "");
        final boolean includeTime = Boolean.TRUE.equals(call.getBoolean("includeTime", false));
        final boolean includePlayers = Boolean.TRUE.equals(call.getBoolean("includePlayers", false));
        final boolean includeTps = Boolean.TRUE.equals(call.getBoolean("includeTps", false));
        final boolean includeWhitelist = Boolean.TRUE.equals(call.getBoolean("includeWhitelist", false));
        final boolean includeGamerule = Boolean.TRUE.equals(call.getBoolean("includeGamerule", false));
        final boolean needsRconQuery = includeTime || includePlayers || includeTps || includeWhitelist || includeGamerule;
        final String requestedWorld = trimOrEmpty(call.getString("activeWorld"));
        final String targetWorld = requestedWorld.isEmpty() ? "world" : requestedWorld;
        final boolean is26Plus = Boolean.TRUE.equals(call.getBoolean("is26Plus", false));

        if (host.isEmpty()) {
            JSObject err = new JSObject();
            err.put("error", "Host is required.");
            call.resolve(err);
            return;
        }

        final String logKey = serverId.isEmpty() ? (host + ":" + rconPort) : serverId;

        EXECUTOR.execute(() -> {
            JSArray playersArr = new JSArray();
            JSArray whitelistArr = new JSArray();
            boolean playersSynced = false;
            boolean whitelistSynced = false;
            boolean rconConnected = false;
            boolean authFailed = false;
            boolean whitelistEnabled = WHITELIST_ENABLED_MAP.getOrDefault(logKey, true);
            Double tpsValue = null;
            Integer timeTicks = null;
            String timeOfDay = null;
            Boolean daylightCycle = null;
            String daylightRule = null;

            if (!needsRconQuery) {
                rconConnected = true;
            } else if (rconPassword != null && !rconPassword.isEmpty()) {
                try (RconSession session = new RconSession(host, rconPort, rconPassword)) {
                    rconConnected = true;
                    // 1. Query online players via /list only when requested (launch/focus, drill down, players tab, or manual sync)
                    if (includePlayers) {
                        String listOut = stripSectionCodes(session.sendCommand("list"));
                        List<String> onlineNames = parseListCommandOutput(listOut);
                        for (String name : onlineNames) {
                            JSObject player = new JSObject();
                            player.put("uuid", "rcon-" + name.toLowerCase(Locale.ROOT));
                            player.put("username", name);
                            player.put("joinedAt", "Online");
                            playersArr.put(player);
                        }
                        playersSynced = true;
                    }

                    // 2. Query whitelist via /whitelist list only when requested (whitelist tab / manual sync)
                    if (includeWhitelist) {
                        try {
                            String wlOut = stripSectionCodes(session.sendCommand("whitelist list"));
                            List<String> wlNames = parseWhitelistOutput(wlOut);
                            for (String name : wlNames) {
                                whitelistArr.put(name);
                            }
                            whitelistSynced = true;
                        } catch (Exception ignored) {
                        }
                    }

                    // 3. Query TPS across Paper/Spigot, Forge, NeoForge, and Vanilla /tick query only when requested
                    if (includeTps) {
                        try {
                            String tpsOut = stripSectionCodes(session.sendCommand("tps"));
                            tpsValue = parseTpsOutput(tpsOut);
                            if (tpsValue == null) {
                                String forgeOut = stripSectionCodes(session.sendCommand("forge tps"));
                                tpsValue = parseForgeTpsOutput(forgeOut);
                            }
                            if (tpsValue == null) {
                                String neoOut = stripSectionCodes(session.sendCommand("neoforge tps"));
                                tpsValue = parseForgeTpsOutput(neoOut);
                            }
                            if (tpsValue == null) {
                                String tickOut = stripSectionCodes(session.sendCommand("tick query"));
                                tpsValue = parseTickQueryTpsOutput(tickOut);
                            }
                        } catch (Exception ignored) {
                        }
                    }

                    // 4. Query world daytime ticks only when requested (metrics page entry / explicit user refresh)
                    if (includeTime) {
                        try {
                            String[] timeCommands = is26Plus
                                    ? new String[] {
                                        "time " + targetWorld,
                                        "time",
                                        "time query daytime",
                                        "time query time"
                                    }
                                    : new String[] {
                                        "time query daytime",
                                        "time " + targetWorld,
                                        "time",
                                        "time query time"
                                    };
                            for (String cmd : timeCommands) {
                                String timeOut = stripSectionCodes(session.sendCommand(cmd));
                                Integer parsed = parseTimeTicksOutput(timeOut, targetWorld);
                                if (parsed != null) {
                                    timeTicks = ((parsed % 24000) + 24000) % 24000;
                                    timeOfDay = classifyTimeOfDay(timeTicks);
                                    break;
                                }
                            }
                        } catch (Exception ignored) {
                        }
                    }

                    // 5. Query daylight gamerule only when requested (macros tab / manual sync)
                    if (includeGamerule) {
                        try {
                            String dcOut = stripSectionCodes(session.sendCommand("gamerule doDaylightCycle"));
                            daylightCycle = parseGameruleBoolean(dcOut);
                            if (daylightCycle != null) {
                                daylightRule = "doDaylightCycle";
                            } else {
                                String atOut = stripSectionCodes(session.sendCommand("gamerule advance_time"));
                                daylightCycle = parseGameruleBoolean(atOut);
                                if (daylightCycle != null) {
                                    daylightRule = "advance_time";
                                } else {
                                    // Check whether advance_time or doDaylightCycle is registered on 26.x
                                    String atNamespacedOut = stripSectionCodes(session.sendCommand("gamerule minecraft:advance_time"));
                                    daylightCycle = parseGameruleBoolean(atNamespacedOut);
                                    if (daylightCycle != null) {
                                        daylightRule = "advance_time";
                                    }
                                }
                            }
                        } catch (Exception ignored) {
                        }
                    }
                } catch (Exception e) {
                    String errMsg = e.getMessage() != null ? e.getMessage().toLowerCase(Locale.ROOT) : "";
                    authFailed = errMsg.contains("authentication failed");
                    // Fallback to SLP sample players if RCON is temporarily unreachable and player list was requested
                    if (includePlayers) {
                        JSObject slp = performSlpPing(host, gamePort);
                        if (slp.optBoolean("online", false)) {
                            playersSynced = true;
                            try {
                                JSONArray samples = slp.optJSONArray("samplePlayers");
                                if (samples != null) {
                                    for (int i = 0; i < samples.length(); i++) {
                                        JSONObject sp = samples.getJSONObject(i);
                                        JSObject p = new JSObject();
                                        p.put("uuid", sp.optString("id", "slp-" + i));
                                        p.put("username", sp.optString("name", "Player"));
                                        p.put("joinedAt", "Online");
                                        playersArr.put(p);
                                    }
                                }
                            } catch (JSONException ignored) {
                            }
                        }
                    }
                }
            } else {
                // No RCON password configured: use SLP sample players when requested
                JSObject slp = performSlpPing(host, gamePort);
                if (slp.optBoolean("online", false)) {
                    rconConnected = true; // No RCON password configured, SLP reachable
                    if (includePlayers) {
                        playersSynced = true;
                        try {
                            JSONArray samples = slp.optJSONArray("samplePlayers");
                            if (samples != null) {
                                for (int i = 0; i < samples.length(); i++) {
                                    JSONObject sp = samples.getJSONObject(i);
                                    JSObject p = new JSObject();
                                    p.put("uuid", sp.optString("id", "slp-" + i));
                                    p.put("username", sp.optString("name", "Player"));
                                    p.put("joinedAt", "Online");
                                    playersArr.put(p);
                                }
                            }
                        } catch (JSONException ignored) {
                        }
                    }
                }
            }

            JSObject result = new JSObject();
            result.put("rconConnected", rconConnected);
            result.put("authFailed", authFailed);
            if (playersSynced) {
                result.put("players", playersArr);
            }
            if (whitelistSynced) {
                result.put("whitelist", whitelistArr);
            }
            result.put("whitelistEnabled", whitelistEnabled);
            result.put("logs", getLogsArray(logKey));
            if (tpsValue != null) {
                result.put("tps", tpsValue);
            }
            if (timeTicks != null) {
                result.put("timeTicks", timeTicks);
                result.put("timeOfDay", timeOfDay);
            }
            if (daylightCycle != null) {
                result.put("daylightCycle", daylightCycle);
            }
            if (daylightRule != null) {
                result.put("daylightRule", daylightRule);
            }
            call.resolve(result);
        });
    }

    @PluginMethod
    public void inspectPlayer(PluginCall call) {
        final String host = trimOrEmpty(call.getString("host"));
        final int port = clampPort(call.getInt("port", 25575), 25575);
        final String password = call.getString("password", "");
        final String username = trimOrEmpty(call.getString("username"));

        if (host.isEmpty() || username.isEmpty()) {
            JSObject err = new JSObject();
            err.put("success", false);
            err.put("error", "Host and username are required.");
            call.resolve(err);
            return;
        }

        if (!Pattern.matches("^[a-zA-Z0-9_]{1,16}$", username)) {
            JSObject err = new JSObject();
            err.put("success", false);
            err.put("error", "Invalid Minecraft username.");
            call.resolve(err);
            return;
        }

        if (password == null || password.isEmpty()) {
            JSObject err = new JSObject();
            err.put("success", false);
            err.put("error", "RCON password is not configured for this server.");
            call.resolve(err);
            return;
        }

        EXECUTOR.execute(() -> {
            try (RconSession session = new RconSession(host, port, password)) {
                JSObject playerInfo = new JSObject();

                // 1. Check playerGameType first; if /data get entity is unsupported or player is absent, abort remaining queries
                String gmOut = stripSectionCodes(session.sendCommand("data get entity " + username + " playerGameType"));
                String gmRaw = extractEntityDataValue(gmOut);
                if (gmRaw == null) {
                    JSObject res = new JSObject();
                    res.put("success", true);
                    res.put("supported", false);
                    res.put("player", playerInfo);
                    call.resolve(res);
                    return;
                }

                String gamemode = parseEntityGamemode(gmRaw);
                if (gamemode != null) {
                    playerInfo.put("gamemode", gamemode);
                }

                // 2. Query Pos ([x, y, z])
                try {
                    String posRaw = extractEntityDataValue(
                            stripSectionCodes(session.sendCommand("data get entity " + username + " Pos"))
                    );
                    JSObject coords = parseEntityPos(posRaw);
                    if (coords != null) {
                        playerInfo.put("coordinates", coords);
                    }
                } catch (Exception ignored) {
                }

                // 3. Query Dimension ("minecraft:overworld", etc.)
                try {
                    String dimRaw = extractEntityDataValue(
                            stripSectionCodes(session.sendCommand("data get entity " + username + " Dimension"))
                    );
                    String dimension = parseEntityDimension(dimRaw);
                    if (dimension != null) {
                        playerInfo.put("dimension", dimension);
                    }
                } catch (Exception ignored) {
                }

                // 4. Query Health (e.g. 20.0f)
                try {
                    String healthRaw = extractEntityDataValue(
                            stripSectionCodes(session.sendCommand("data get entity " + username + " Health"))
                    );
                    Double health = parseEntityFloat(healthRaw);
                    if (health != null) {
                        playerInfo.put("health", Math.round(Math.max(0.0, health) * 10.0) / 10.0);
                    }
                } catch (Exception ignored) {
                }

                // 5. Query foodLevel (e.g. 20)
                try {
                    String foodRaw = extractEntityDataValue(
                            stripSectionCodes(session.sendCommand("data get entity " + username + " foodLevel"))
                    );
                    Integer food = parseEntityInt(foodRaw);
                    if (food != null) {
                        playerInfo.put("food", Math.max(0, food));
                    }
                } catch (Exception ignored) {
                }

                JSObject res = new JSObject();
                res.put("success", true);
                res.put("supported", true);
                res.put("player", playerInfo);
                call.resolve(res);
            } catch (Exception e) {
                String msg = friendlyNetworkError(e, host, port);
                boolean authFailed = msg.toLowerCase(Locale.ROOT).contains("authentication failed");

                JSObject res = new JSObject();
                res.put("success", false);
                res.put("authFailed", authFailed);
                res.put("error", msg);
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void exportConfigFile(PluginCall call) {
        final String filename = trimOrEmpty(call.getString("filename"));
        final String content = call.getString("content", "");
        final String resolvedName = filename.isEmpty() ? "mineadmin_servers.json" : filename;

        pendingExportContent = content != null ? content : "[]";

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, resolvedName);
        startActivityForResult(call, intent, "handleExportFileResult");
    }

    @ActivityCallback
    private void handleExportFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
            Uri uri = result.getData().getData();
            try (OutputStream os = getContext().getContentResolver().openOutputStream(uri)) {
                if (os == null) {
                    JSObject err = new JSObject();
                    err.put("saved", false);
                    err.put("error", "Could not open destination file stream.");
                    call.resolve(err);
                    return;
                }
                os.write(pendingExportContent.getBytes(StandardCharsets.UTF_8));
                os.flush();
                JSObject ok = new JSObject();
                ok.put("saved", true);
                call.resolve(ok);
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("saved", false);
                err.put("error", e.getMessage() != null ? e.getMessage() : "Failed to write file.");
                call.resolve(err);
            } finally {
                pendingExportContent = "";
            }
            return;
        }

        pendingExportContent = "";
        JSObject cancelled = new JSObject();
        cancelled.put("saved", false);
        cancelled.put("cancelled", true);
        call.resolve(cancelled);
    }

    @PluginMethod
    public void clearLogs(PluginCall call) {
        final String serverId = trimOrEmpty(call.getString("serverId"));
        if (!serverId.isEmpty()) {
            SERVER_LOGS.remove(serverId);
        }
        JSObject res = new JSObject();
        res.put("success", true);
        call.resolve(res);
    }

    @PluginMethod
    public void checkBiometricAvailability(PluginCall call) {
        final int authenticators =
                BiometricManager.Authenticators.BIOMETRIC_STRONG
                        | BiometricManager.Authenticators.BIOMETRIC_WEAK;
        final int statusCode = BiometricManager.from(getContext()).canAuthenticate(authenticators);

        JSObject res = new JSObject();
        switch (statusCode) {
            case BiometricManager.BIOMETRIC_SUCCESS:
                res.put("available", true);
                res.put("status", "available");
                res.put("label", "Fingerprint / Face Unlock Ready");
                break;
            case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
                res.put("available", false);
                res.put("status", "none_enrolled");
                res.put("label", "No biometrics enrolled in Android Settings");
                break;
            case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE:
                res.put("available", false);
                res.put("status", "no_hardware");
                res.put("label", "No biometric hardware detected");
                break;
            case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE:
                res.put("available", false);
                res.put("status", "hw_unavailable");
                res.put("label", "Biometric hardware currently unavailable");
                break;
            case BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED:
                res.put("available", false);
                res.put("status", "security_update_required");
                res.put("label", "Biometric security update required");
                break;
            default:
                res.put("available", false);
                res.put("status", "unavailable");
                res.put("label", "Biometric unlock unavailable on this device");
                break;
        }
        call.resolve(res);
    }

    @PluginMethod
    public void authenticateBiometric(PluginCall call) {
        final AppCompatActivity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject res = new JSObject();
            res.put("authenticated", false);
            res.put("error", "Biometric prompt unavailable in current state.");
            call.resolve(res);
            return;
        }

        final int authenticators =
                BiometricManager.Authenticators.BIOMETRIC_STRONG
                        | BiometricManager.Authenticators.BIOMETRIC_WEAK;
        final int canAuth = BiometricManager.from(activity).canAuthenticate(authenticators);
        if (canAuth != BiometricManager.BIOMETRIC_SUCCESS) {
            JSObject res = new JSObject();
            res.put("authenticated", false);
            res.put("unavailable", true);
            res.put("error", canAuth == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED
                    ? "No biometrics enrolled in Android Settings."
                    : "Biometric authentication is not available on this device.");
            call.resolve(res);
            return;
        }

        final String rawTitle = trimOrEmpty(call.getString("title"));
        final String rawSubtitle = trimOrEmpty(call.getString("subtitle"));
        final String rawNegative = trimOrEmpty(call.getString("negativeButtonText"));

        final String title = rawTitle.isEmpty() ? "Unlock MineAdmin Vault" : rawTitle;
        final String subtitle = rawSubtitle.isEmpty() ? "Verify your identity to access saved servers" : rawSubtitle;
        final String negativeText = rawNegative.isEmpty() ? "Use Master PIN" : rawNegative;

        final AtomicBoolean settled = new AtomicBoolean(false);

        activity.runOnUiThread(() -> {
            try {
                Executor executor = ContextCompat.getMainExecutor(activity);
                BiometricPrompt prompt = new BiometricPrompt(
                        activity,
                        executor,
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                super.onAuthenticationError(errorCode, errString);
                                if (settled.compareAndSet(false, true)) {
                                    boolean cancelled = errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                                            || errorCode == BiometricPrompt.ERROR_USER_CANCELED
                                            || errorCode == BiometricPrompt.ERROR_CANCELED;
                                    JSObject res = new JSObject();
                                    res.put("authenticated", false);
                                    res.put("cancelled", cancelled);
                                    res.put("errorCode", errorCode);
                                    res.put("error", errString.toString());
                                    call.resolve(res);
                                }
                            }

                            @Override
                            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                                super.onAuthenticationSucceeded(result);
                                if (settled.compareAndSet(false, true)) {
                                    JSObject res = new JSObject();
                                    res.put("authenticated", true);
                                    call.resolve(res);
                                }
                            }

                            @Override
                            public void onAuthenticationFailed() {
                                super.onAuthenticationFailed();
                                // Keep prompt open so the user can retry or choose PIN fallback.
                            }
                        }
                );

                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(title)
                        .setSubtitle(subtitle)
                        .setNegativeButtonText(negativeText)
                        .setAllowedAuthenticators(authenticators)
                        .setConfirmationRequired(false)
                        .build();

                prompt.authenticate(promptInfo);
            } catch (Exception e) {
                if (settled.compareAndSet(false, true)) {
                    JSObject res = new JSObject();
                    res.put("authenticated", false);
                    res.put("error", e.getMessage() != null ? e.getMessage() : "Failed to open biometric prompt.");
                    call.resolve(res);
                }
            }
        });
    }

    // =========================================================================
    // MINECRAFT SERVER LIST PING (SLP 1.7+)
    // =========================================================================

    private JSObject performSlpPing(String host, int port) {
        JSObject out = new JSObject();
        long startNs = System.nanoTime();

        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), CONNECT_TIMEOUT_MS);
            socket.setSoTimeout(READ_TIMEOUT_MS);

            DataOutputStream dos = new DataOutputStream(socket.getOutputStream());
            DataInputStream dis = new DataInputStream(socket.getInputStream());

            // 1. Handshake Packet (0x00)
            ByteArrayOutputStream handshakeBody = new ByteArrayOutputStream();
            writeVarInt(handshakeBody, 0x00);
            writeVarInt(handshakeBody, PROTOCOL_VERSION);
            writeVarIntString(handshakeBody, host);
            handshakeBody.write((port >> 8) & 0xFF);
            handshakeBody.write(port & 0xFF);
            writeVarInt(handshakeBody, 1); // Next state = Status (1)

            byte[] handshakeBytes = handshakeBody.toByteArray();
            writeVarInt(dos, handshakeBytes.length);
            dos.write(handshakeBytes);

            // 2. Status Request Packet (0x00)
            writeVarInt(dos, 1);
            dos.writeByte(0x00);
            dos.flush();

            // 3. Read Status Response Packet
            int packetLen = readVarInt(dis);
            if (packetLen <= 0) {
                throw new IOException("Empty SLP response packet.");
            }
            int packetId = readVarInt(dis);
            if (packetId != 0x00) {
                throw new IOException("Unexpected SLP packet ID: " + packetId);
            }

            int jsonLen = readVarInt(dis);
            if (jsonLen <= 0 || jsonLen > 1048576) {
                throw new IOException("Invalid SLP JSON payload length: " + jsonLen);
            }

            byte[] jsonBytes = new byte[jsonLen];
            dis.readFully(jsonBytes);
            long responseMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);

            // 4. Optional SLP Ping/Pong packet for pure round-trip latency
            long pingMs = responseMs;
            try {
                long pingStartNs = System.nanoTime();
                ByteArrayOutputStream pingBody = new ByteArrayOutputStream();
                writeVarInt(pingBody, 0x01);
                long now = System.currentTimeMillis();
                ByteBuffer bb = ByteBuffer.allocate(8);
                bb.putLong(now);
                pingBody.write(bb.array());
                byte[] pingBytes = pingBody.toByteArray();
                writeVarInt(dos, pingBytes.length);
                dos.write(pingBytes);
                dos.flush();

                int pongLen = readVarInt(dis);
                if (pongLen > 0) {
                    int pongId = readVarInt(dis);
                    if (pongId == 0x01) {
                        byte[] pongPayload = new byte[8];
                        dis.readFully(pongPayload);
                        pingMs = Math.max(1L, (System.nanoTime() - pingStartNs) / 1_000_000L);
                    }
                }
            } catch (Exception ignored) {
                // Keep handshake/status latency if server closes after status JSON
            }

            String jsonString = new String(jsonBytes, StandardCharsets.UTF_8);
            JSONObject statusJson = new JSONObject(jsonString);

            String motd = "A Minecraft Server";
            if (statusJson.has("description")) {
                motd = extractMotd(statusJson.get("description"));
            }

            int playersOnline = 0;
            int playersMax = 0;
            JSArray samplePlayers = new JSArray();
            if (statusJson.has("players") && !statusJson.isNull("players")) {
                JSONObject playersObj = statusJson.getJSONObject("players");
                playersOnline = playersObj.optInt("online", 0);
                playersMax = playersObj.optInt("max", 0);
                JSONArray sample = playersObj.optJSONArray("sample");
                if (sample != null) {
                    for (int i = 0; i < sample.length(); i++) {
                        JSONObject sp = sample.optJSONObject(i);
                        if (sp != null) {
                            JSObject entry = new JSObject();
                            entry.put("name", sp.optString("name", "Player"));
                            entry.put("id", sp.optString("id", "slp-" + i));
                            samplePlayers.put(entry);
                        }
                    }
                }
            }

            String versionName = "Java Edition";
            int protocol = PROTOCOL_VERSION;
            if (statusJson.has("version") && !statusJson.isNull("version")) {
                JSONObject verObj = statusJson.getJSONObject("version");
                versionName = verObj.optString("name", "Java Edition");
                protocol = verObj.optInt("protocol", PROTOCOL_VERSION);
            }

            out.put("online", true);
            out.put("motd", motd);
            out.put("pingMs", pingMs);
            out.put("playersOnline", playersOnline);
            out.put("playersMax", playersMax);
            out.put("version", versionName);
            out.put("protocol", protocol);
            out.put("samplePlayers", samplePlayers);
            if (statusJson.has("favicon") && !statusJson.isNull("favicon")) {
                out.put("favicon", statusJson.optString("favicon"));
            }
            return out;

        } catch (Exception e) {
            out.put("online", false);
            out.put("error", friendlyNetworkError(e, host, port));
            return out;
        }
    }

    private static String extractMotd(Object desc) {
        if (desc == null || desc == JSONObject.NULL) {
            return "";
        }
        if (desc instanceof String) {
            return (String) desc;
        }
        if (desc instanceof JSONObject) {
            JSONObject obj = (JSONObject) desc;
            StringBuilder sb = new StringBuilder();

            String color = obj.optString("color", "");
            if (!color.isEmpty() && MC_COLOR_CODES.containsKey(color)) {
                sb.append(MC_COLOR_CODES.get(color));
            }
            if (obj.optBoolean("bold", false)) sb.append("§l");
            if (obj.optBoolean("italic", false)) sb.append("§o");
            if (obj.optBoolean("underlined", false)) sb.append("§n");
            if (obj.optBoolean("strikethrough", false)) sb.append("§m");
            if (obj.optBoolean("obfuscated", false)) sb.append("§k");

            String text = obj.optString("text", "");
            if (!text.isEmpty()) {
                sb.append(text);
            } else if (obj.has("translate")) {
                sb.append(obj.optString("translate", ""));
            }

            JSONArray extra = obj.optJSONArray("extra");
            if (extra != null) {
                for (int i = 0; i < extra.length(); i++) {
                    sb.append(extractMotd(extra.opt(i)));
                }
            }
            return sb.toString();
        }
        if (desc instanceof JSONArray) {
            JSONArray arr = (JSONArray) desc;
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < arr.length(); i++) {
                sb.append(extractMotd(arr.opt(i)));
            }
            return sb.toString();
        }
        return String.valueOf(desc);
    }

    private static void writeVarInt(OutputStream out, int value) throws IOException {
        int v = value;
        while (true) {
            if ((v & ~0x7F) == 0) {
                out.write(v);
                return;
            }
            out.write((v & 0x7F) | 0x80);
            v >>>= 7;
        }
    }

    private static void writeVarIntString(OutputStream out, String s) throws IOException {
        byte[] bytes = s.getBytes(StandardCharsets.UTF_8);
        writeVarInt(out, bytes.length);
        out.write(bytes);
    }

    private static int readVarInt(InputStream in) throws IOException {
        int numRead = 0;
        int result = 0;
        byte read;
        do {
            int r = in.read();
            if (r == -1) {
                throw new EOFException("Unexpected end of stream while reading VarInt.");
            }
            read = (byte) r;
            int value = (read & 0x7F);
            result |= (value << (7 * numRead));

            numRead++;
            if (numRead > 5) {
                throw new IOException("VarInt is too big.");
            }
        } while ((read & 0x80) != 0);
        return result;
    }

    // =========================================================================
    // SOURCE RCON PROTOCOL SESSION
    // =========================================================================

    private static final class RconPacket {
        final int requestId;
        final int type;
        final String payload;

        RconPacket(int requestId, int type, String payload) {
            this.requestId = requestId;
            this.type = type;
            this.payload = payload;
        }
    }

    private static final class RconSession implements AutoCloseable {
        private final Socket socket;
        private final DataInputStream in;
        private final OutputStream out;

        RconSession(String host, int port, String password) throws IOException {
            this.socket = new Socket();
            this.socket.connect(new InetSocketAddress(host, port), CONNECT_TIMEOUT_MS);
            this.socket.setSoTimeout(READ_TIMEOUT_MS);
            this.in = new DataInputStream(this.socket.getInputStream());
            this.out = this.socket.getOutputStream();
            authenticate(password);
        }

        private void authenticate(String password) throws IOException {
            int authId = REQ_COUNTER.incrementAndGet();
            sendPacket(authId, RCON_TYPE_AUTH, password);

            // Some RCON servers emit an empty type 0 packet before the type 2 auth response.
            for (int attempts = 0; attempts < 4; attempts++) {
                RconPacket pkt = readPacket();
                if (pkt.type == RCON_TYPE_AUTH_RESPONSE) {
                    if (pkt.requestId == -1 || pkt.requestId != authId) {
                        throw new IOException("RCON authentication failed: Invalid RCON password.");
                    }
                    return;
                }
            }
            throw new IOException("RCON authentication failed: No auth response received from server.");
        }

        String sendCommand(String command) throws IOException {
            int cmdId = REQ_COUNTER.incrementAndGet();
            int sentinelId = REQ_COUNTER.incrementAndGet();

            socket.setSoTimeout(READ_TIMEOUT_MS);
            sendPacket(cmdId, RCON_TYPE_COMMAND, command);
            // Sentinel packet to cleanly detect end of multi-packet responses
            sendPacket(sentinelId, RCON_TYPE_RESPONSE, "");

            StringBuilder combined = new StringBuilder();
            boolean receivedAny = false;

            while (true) {
                try {
                    RconPacket pkt = readPacket();
                    if (pkt.requestId == sentinelId) {
                        break;
                    }
                    if (pkt.requestId == cmdId) {
                        receivedAny = true;
                        combined.append(pkt.payload);
                        // Once the first payload packet arrives, drain remaining fragments quickly
                        socket.setSoTimeout(DRAIN_TIMEOUT_MS);
                    }
                } catch (SocketTimeoutException timeout) {
                    if (receivedAny) {
                        break;
                    }
                    throw timeout;
                }
            }
            socket.setSoTimeout(READ_TIMEOUT_MS);
            return combined.toString();
        }

        private void sendPacket(int requestId, int type, String payload) throws IOException {
            byte[] payloadBytes = (payload != null ? payload : "").getBytes(StandardCharsets.UTF_8);
            int bodyLength = 4 + 4 + payloadBytes.length + 2;

            ByteBuffer buffer = ByteBuffer.allocate(4 + bodyLength).order(ByteOrder.LITTLE_ENDIAN);
            buffer.putInt(bodyLength);
            buffer.putInt(requestId);
            buffer.putInt(type);
            buffer.put(payloadBytes);
            buffer.put((byte) 0x00);
            buffer.put((byte) 0x00);

            out.write(buffer.array());
            out.flush();
        }

        private RconPacket readPacket() throws IOException {
            byte[] lenBytes = new byte[4];
            in.readFully(lenBytes);
            int length = ByteBuffer.wrap(lenBytes).order(ByteOrder.LITTLE_ENDIAN).getInt();

            if (length < 10 || length > 1048576) {
                throw new IOException("Invalid RCON packet length: " + length);
            }

            byte[] body = new byte[length];
            in.readFully(body);
            ByteBuffer bb = ByteBuffer.wrap(body).order(ByteOrder.LITTLE_ENDIAN);
            int reqId = bb.getInt();
            int type = bb.getInt();
            int payloadLen = Math.max(0, length - 10);
            String payload = new String(body, 8, payloadLen, StandardCharsets.UTF_8);
            return new RconPacket(reqId, type, payload);
        }

        @Override
        public void close() {
            try {
                socket.close();
            } catch (IOException ignored) {
            }
        }
    }

    // =========================================================================
    // PARSERS & LOG BUFFER HELPERS
    // =========================================================================

    private static List<String> parseListCommandOutput(String output) {
        List<String> players = new ArrayList<>();
        if (output == null || output.isEmpty()) return players;

        int colonIdx = output.lastIndexOf(':');
        if (colonIdx == -1 || colonIdx == output.length() - 1) return players;

        String tail = output.substring(colonIdx + 1).trim();
        if (tail.isEmpty()) return players;

        String[] parts = tail.split(",");
        for (String part : parts) {
            String clean = part.trim();
            if (!clean.isEmpty() && !clean.equalsIgnoreCase("none")) {
                players.add(clean);
            }
        }
        return players;
    }

    private static List<String> parseWhitelistOutput(String output) {
        List<String> entries = new ArrayList<>();
        if (output == null || output.isEmpty()) return entries;
        if (output.toLowerCase(Locale.ROOT).contains("there are no whitelisted players")) {
            return entries;
        }

        int colonIdx = output.lastIndexOf(':');
        if (colonIdx == -1 || colonIdx == output.length() - 1) return entries;

        String tail = output.substring(colonIdx + 1).trim();
        if (tail.isEmpty()) return entries;

        String[] parts = tail.split(",");
        for (String part : parts) {
            String clean = part.trim();
            if (!clean.isEmpty()) {
                entries.add(clean);
            }
        }
        return entries;
    }

    private static Double parseTpsOutput(String output) {
        if (output == null || output.isEmpty() || isCommandErrorOutput(output)) return null;
        int colonIdx = output.indexOf(':');
        String target = colonIdx >= 0 ? output.substring(colonIdx + 1) : output;
        Matcher m = Pattern.compile("\\*?(\\d+(?:\\.\\d+)?)").matcher(target);
        if (m.find()) {
            try {
                double val = Double.parseDouble(m.group(1));
                return Math.min(20.0, Math.max(0.0, val));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static Double parseForgeTpsOutput(String output) {
        if (output == null || output.isEmpty() || isCommandErrorOutput(output)) return null;
        Matcher overall = Pattern.compile("Overall:.*?Mean TPS:\\s*(\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE | Pattern.DOTALL).matcher(output);
        if (overall.find()) {
            try {
                double val = Double.parseDouble(overall.group(1));
                return Math.min(20.0, Math.max(0.0, val));
            } catch (NumberFormatException ignored) {
            }
        }
        Matcher anyMean = Pattern.compile("Mean TPS:\\s*(\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE).matcher(output);
        if (anyMean.find()) {
            try {
                double val = Double.parseDouble(anyMean.group(1));
                return Math.min(20.0, Math.max(0.0, val));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static Double parseTickQueryTpsOutput(String output) {
        if (output == null || output.isEmpty() || isCommandErrorOutput(output)) return null;
        double targetRate = 20.0;
        Matcher rateMatcher = Pattern.compile("Target tick rate:\\s*(\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE).matcher(output);
        if (rateMatcher.find()) {
            try {
                targetRate = Double.parseDouble(rateMatcher.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        Matcher avgMatcher = Pattern.compile("Average time per tick:\\s*(\\d+(?:\\.\\d+)?)\\s*ms", Pattern.CASE_INSENSITIVE).matcher(output);
        if (avgMatcher.find()) {
            try {
                double avgMspt = Double.parseDouble(avgMatcher.group(1));
                double budgetMs = 1000.0 / Math.max(1.0, targetRate);
                double tps = avgMspt <= budgetMs ? targetRate : Math.min(targetRate, 1000.0 / avgMspt);
                return Math.round(Math.max(0.0, tps) * 100.0) / 100.0;
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static Integer parseTimeTicksOutput(String output, String targetWorld) {
        if (output == null || output.isEmpty() || isCommandErrorOutput(output)) return null;

        // If /time listed multiple worlds/dimensions, prioritize lines matching exact targetWorld (or overworld fallback)
        String scopedOutput = output;
        String[] lines = output.split("\\r?\\n");
        if (lines.length > 1 && targetWorld != null && !targetWorld.isEmpty()) {
            String worldLower = targetWorld.toLowerCase(Locale.ROOT);
            Pattern worldPattern = Pattern.compile("(?<![a-z0-9_:-])" + Pattern.quote(worldLower) + "(?![a-z0-9_])");
            StringBuilder matched = new StringBuilder();
            for (String line : lines) {
                String lower = line.toLowerCase(Locale.ROOT);
                if (worldPattern.matcher(lower).find()
                        || (worldLower.equals("world") && lower.contains("overworld"))) {
                    matched.append(line).append('\n');
                }
            }
            if (matched.length() > 0) {
                scopedOutput = matched.toString();
            }
        }

        Integer parsedScoped = extractTicksFromTimeText(scopedOutput);
        if (parsedScoped != null) {
            return parsedScoped;
        }
        return scopedOutput.equals(output) ? null : extractTicksFromTimeText(output);
    }

    private static Integer extractTicksFromTimeText(String text) {
        if (text == null || text.isEmpty()) return null;

        // 1. Explicit tick counts like "(4000 ticks)" or "4000 ticks"
        Matcher explicitTicks = Pattern.compile("(\\d+)\\s*ticks?\\b", Pattern.CASE_INSENSITIVE).matcher(text);
        if (explicitTicks.find()) {
            try {
                return Integer.parseInt(explicitTicks.group(1));
            } catch (NumberFormatException ignored) {
            }
        }

        // 2. Vanilla "The time is <ticks>" (avoid matching HH:MM like "10:00")
        Matcher legacy = Pattern.compile("the time is\\s+(\\d+)(?!:)\\b", Pattern.CASE_INSENSITIVE).matcher(text);
        if (legacy.find()) {
            try {
                return Integer.parseInt(legacy.group(1));
            } catch (NumberFormatException ignored) {
            }
        }

        // 3. Generic "is <ticks>" / ": <ticks>" (avoid matching HH:MM clock strings)
        Matcher modern = Pattern.compile("(?:is at|is|:)\\s+(\\d+)t?(?!:)\\b", Pattern.CASE_INSENSITIVE).matcher(text);
        if (modern.find()) {
            try {
                return Integer.parseInt(modern.group(1));
            } catch (NumberFormatException ignored) {
            }
        }

        // 4. Compact tick notation like "6000t"
        Matcher suffixed = Pattern.compile("\\b(\\d+)t\\b", Pattern.CASE_INSENSITIVE).matcher(text);
        if (suffixed.find()) {
            try {
                return Integer.parseInt(suffixed.group(1));
            } catch (NumberFormatException ignored) {
            }
        }

        // 5. Clock format fallback (e.g. "10:00 AM", "8:30 PM", "14:00")
        Matcher clockAmPm = Pattern.compile("\\b(\\d{1,2}):(\\d{2})\\s*(am|pm)\\b", Pattern.CASE_INSENSITIVE).matcher(text);
        if (clockAmPm.find()) {
            try {
                int hour = Integer.parseInt(clockAmPm.group(1));
                int min = Integer.parseInt(clockAmPm.group(2));
                boolean isPm = clockAmPm.group(3).equalsIgnoreCase("pm");
                int hour24 = isPm ? (hour == 12 ? 12 : (hour % 12) + 12) : (hour == 12 ? 0 : hour % 12);
                int hourTicks = ((hour24 - 6 + 24) % 24) * 1000;
                int minTicks = Math.round((min * 1000.0f) / 60.0f);
                return (hourTicks + minTicks) % 24000;
            } catch (NumberFormatException ignored) {
            }
        }

        Matcher clock24 = Pattern.compile("\\b(\\d{1,2}):(\\d{2})\\b").matcher(text);
        if (clock24.find()) {
            try {
                int hour24 = Integer.parseInt(clock24.group(1)) % 24;
                int min = Integer.parseInt(clock24.group(2));
                int hourTicks = ((hour24 - 6 + 24) % 24) * 1000;
                int minTicks = Math.round((min * 1000.0f) / 60.0f);
                return (hourTicks + minTicks) % 24000;
            } catch (NumberFormatException ignored) {
            }
        }

        // 6. Strip namespaced resource ids and HH:MM strings, then match any standalone integer
        String cleaned = text
                .replaceAll("[a-z0-9_.-]+:[a-z0-9_./-]+", " ")
                .replaceAll("\\b\\d{1,2}:\\d{2}(?::\\d{2})?\\b", " ");
        Matcher fallback = Pattern.compile("\\b(\\d+)\\b").matcher(cleaned);
        if (fallback.find()) {
            try {
                return Integer.parseInt(fallback.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static boolean isCommandErrorOutput(String output) {
        if (output == null) return true;
        String lower = output.toLowerCase(Locale.ROOT);
        return lower.contains("unknown")
                || lower.contains("incomplete")
                || lower.contains("incorrect")
                || lower.contains("invalid")
                || lower.contains("no such")
                || lower.contains("not found")
                || lower.contains("failed");
    }

    private static Boolean parseGameruleBoolean(String output) {
        if (output == null || output.isEmpty() || isCommandErrorOutput(output)) return null;
        Matcher m = Pattern.compile("\\b(true|false)\\b", Pattern.CASE_INSENSITIVE).matcher(output);
        Boolean lastMatch = null;
        while (m.find()) {
            lastMatch = Boolean.parseBoolean(m.group(1));
        }
        return lastMatch;
    }

    private static String extractEntityDataValue(String output) {
        if (output == null || output.isEmpty() || isCommandErrorOutput(output)) return null;
        String marker = "has the following entity data:";
        int idx = output.toLowerCase(Locale.ROOT).indexOf(marker);
        if (idx == -1) return null;
        String tail = output.substring(idx + marker.length()).trim();
        return tail.isEmpty() ? null : tail;
    }

    private static String parseEntityGamemode(String raw) {
        Integer code = parseEntityInt(raw);
        if (code == null) return null;
        switch (code) {
            case 0:
                return "survival";
            case 1:
                return "creative";
            case 2:
                return "adventure";
            case 3:
                return "spectator";
            default:
                return null;
        }
    }

    private static JSObject parseEntityPos(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        Matcher m = Pattern.compile("(-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)[dDfF]?").matcher(raw);
        double[] vals = new double[3];
        int count = 0;
        while (m.find() && count < 3) {
            try {
                vals[count++] = Double.parseDouble(m.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        if (count < 3) return null;
        JSObject coords = new JSObject();
        coords.put("x", Math.round(vals[0]));
        coords.put("y", Math.round(vals[1]));
        coords.put("z", Math.round(vals[2]));
        return coords;
    }

    private static String parseEntityDimension(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        String cleaned = raw.trim();
        if (cleaned.startsWith("\"") && cleaned.endsWith("\"") && cleaned.length() >= 2) {
            cleaned = cleaned.substring(1, cleaned.length() - 1).trim();
        }
        if (cleaned.isEmpty()) return null;

        String lower = cleaned.toLowerCase(Locale.ROOT);
        if (lower.equals("minecraft:overworld") || lower.equals("overworld") || lower.equals("0")) {
            return "overworld";
        }
        if (lower.equals("minecraft:the_nether") || lower.equals("the_nether") || lower.equals("-1")) {
            return "the_nether";
        }
        if (lower.equals("minecraft:the_end") || lower.equals("the_end") || lower.equals("1")) {
            return "the_end";
        }
        return cleaned;
    }

    private static Double parseEntityFloat(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        Matcher m = Pattern.compile("(-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)[fFdD]?").matcher(raw.trim());
        if (m.find()) {
            try {
                return Double.parseDouble(m.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static Integer parseEntityInt(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        Matcher m = Pattern.compile("(-?\\d+)[bBsSlL]?").matcher(raw.trim());
        if (m.find()) {
            try {
                return Integer.parseInt(m.group(1));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static String classifyTimeOfDay(int ticks) {
        int t = ticks % 24000;
        if (t < 4000) return "day";
        if (t < 11000) return "noon";
        if (t < 13000) return "sunset";
        if (t < 17000) return "night";
        if (t < 22000) return "midnight";
        return "day";
    }

    private static String stripSectionCodes(String text) {
        if (text == null) return "";
        return text.replaceAll("§[0-9a-fk-orA-FK-OR]", "");
    }

    private static String detectLogLevel(String line) {
        String lower = stripSectionCodes(line).toLowerCase(Locale.ROOT);
        if (lower.contains("error") || lower.contains("failed") || lower.contains("unknown or incomplete") || lower.contains("incorrect argument")) {
            return "ERROR";
        }
        if (lower.contains("warn") || lower.contains("cannot")) {
            return "WARN";
        }
        return "INFO";
    }

    private static void appendLog(String serverKey, String level, String text, String source) {
        List<JSObject> logs = SERVER_LOGS.computeIfAbsent(serverKey, k -> Collections.synchronizedList(new ArrayList<>()));
        String timestamp = new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date());

        JSObject entry = new JSObject();
        entry.put("id", "native_" + System.currentTimeMillis() + "_" + REQ_COUNTER.incrementAndGet());
        entry.put("timestamp", timestamp);
        entry.put("level", level);
        entry.put("text", text);
        entry.put("source", source);

        synchronized (logs) {
            logs.add(entry);
            while (logs.size() > MAX_LOG_HISTORY) {
                logs.remove(0);
            }
        }
    }

    private static JSArray getLogsArray(String serverKey) {
        JSArray arr = new JSArray();
        List<JSObject> logs = SERVER_LOGS.get(serverKey);
        if (logs == null) return arr;
        synchronized (logs) {
            for (JSObject log : logs) {
                arr.put(log);
            }
        }
        return arr;
    }

    private static String trimOrEmpty(String s) {
        return s == null ? "" : s.trim();
    }

    private static int clampPort(Integer port, int fallback) {
        if (port == null || port < 1 || port > 65535) return fallback;
        return port;
    }

    private static String friendlyNetworkError(Exception e, String host, int port) {
        if (e instanceof UnknownHostException) {
            return "Could not resolve hostname \"" + host + "\". Check the IP/domain and network connection.";
        }
        if (e instanceof SocketTimeoutException) {
            return "Connection to " + host + ":" + port + " timed out. Check firewall/port forwarding.";
        }
        if (e instanceof ConnectException) {
            return "Connection refused at " + host + ":" + port + ". Verify the server is running and the port is open.";
        }
        String msg = e.getMessage();
        return (msg != null && !msg.trim().isEmpty()) ? msg : ("Network error reaching " + host + ":" + port);
    }
}

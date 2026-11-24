import { DestructiveCommandCheck } from '../types/minecraft';

interface Rule {
  pattern: RegExp;
  title: string;
  getWarning: (match: RegExpMatchArray) => string;
  impactLevel: 'CRITICAL' | 'HIGH';
  getTarget?: (match: RegExpMatchArray) => string;
  requireDoubleConfirm?: boolean;
}

const DESTRUCTIVE_RULES: Rule[] = [
  {
    pattern: /^\/?(stop|shutdown)\b/i,
    title: 'Stop Minecraft Server',
    getWarning: () => 'Halts the server process and disconnects all connected players immediately.',
    impactLevel: 'CRITICAL',
  },
  {
    pattern: /^\/?restart\b/i,
    title: 'Restart Minecraft Server',
    getWarning: () => 'Restarts the entire server process. Active players will be disconnected during the reboot cycle.',
    impactLevel: 'CRITICAL',
  },
  {
    pattern: /^\/?reload(\s+confirm)?\b/i,
    title: 'Reload Server Plugins',
    getWarning: () => 'Reloading plugins at runtime can break plugin states, clear caches, or trigger memory leaks.',
    impactLevel: 'HIGH',
  },
  {
    pattern: /^\/?op\s+([a-zA-Z0-9_]{1,16})/i,
    title: 'Grant Operator (OP) Status',
    getWarning: (m) => `Grants "${m[1]}" full server operator privileges, giving them unrestricted console access and administrative powers.`,
    impactLevel: 'CRITICAL',
    getTarget: (m) => m[1],
    requireDoubleConfirm: true,
  },
  {
    pattern: /^\/?deop\s+([a-zA-Z0-9_]{1,16})/i,
    title: 'Revoke Operator Status',
    getWarning: (m) => `Revokes operator privileges from "${m[1]}", removing their administrative command permissions.`,
    impactLevel: 'HIGH',
    getTarget: (m) => m[1],
  },
  {
    pattern: /^\/?ban-ip\s+(\S+)/i,
    title: 'Ban IP Address',
    getWarning: (m) => `Bans IP address "${m[1]}" from connecting to this server. Any players sharing this IP will be blocked.`,
    impactLevel: 'CRITICAL',
    getTarget: (m) => m[1],
  },
  {
    pattern: /^\/?ban\s+([a-zA-Z0-9_]{1,16})/i,
    title: 'Ban Player Account',
    getWarning: (m) => `Permanently adds "${m[1]}" to the server banlist and forcefully kicks them from the game.`,
    impactLevel: 'HIGH',
    getTarget: (m) => m[1],
  },
  {
    pattern: /^\/?kick\s+([a-zA-Z0-9_]{1,16})/i,
    title: 'Kick Player From Server',
    getWarning: (m) => `Forcefully disconnects "${m[1]}" from the server session.`,
    impactLevel: 'HIGH',
    getTarget: (m) => m[1],
  },
  {
    pattern: /^\/?kill\s+(@a|@e)\b/i,
    title: 'Kill All Players or Entities',
    getWarning: (m) => `Executes /kill on "${m[1]}", instantly terminating everyone in the loaded worlds.`,
    impactLevel: 'CRITICAL',
  },
  {
    pattern: /^\/?clear\s+(@a|@e)\b/i,
    title: 'Wipe All Inventories',
    getWarning: () => 'Clears all items and equipment from every player on the server without recovery.',
    impactLevel: 'CRITICAL',
  },
  {
    pattern: /^\/?clear(?:\s+(\S+))?\b/i,
    title: 'Clear Player Inventory',
    getWarning: (m) =>
      m[1]
        ? `Permanently removes all items and equipment from "${m[1]}"'s inventory without recovery.`
        : 'Permanently clears inventory items without recovery.',
    impactLevel: 'HIGH',
    getTarget: (m) => m[1] || '',
  },
  {
    pattern: /^\/?whitelist\s+off\b/i,
    title: 'Disable Whitelist Protection',
    getWarning: () => 'Disables whitelist security! Any player with a valid Minecraft account will be allowed to join.',
    impactLevel: 'HIGH',
  },
];

function extractExecutedSubcommand(command: string): string {
  let current = command.trim();
  // Strip repeated `/execute ... run ` chains so wrapped destructive commands are still caught
  for (let i = 0; i < 4; i++) {
    const clean = current.startsWith('/') ? current.slice(1).trim() : current;
    if (!/^execute\b/i.test(clean)) break;
    const runMatch = clean.match(/\brun\s+(.+)$/i);
    if (!runMatch) break;
    current = runMatch[1].trim();
  }
  return current;
}

export function checkDestructiveCommand(commandText: string): DestructiveCommandCheck {
  const trimmed = commandText.trim();
  if (!trimmed) {
    return {
      isDestructive: false,
      title: '',
      warning: '',
      impactLevel: 'HIGH',
    };
  }

  const effectiveCommand = extractExecutedSubcommand(trimmed);
  const candidates = effectiveCommand !== trimmed ? [effectiveCommand, trimmed] : [trimmed];

  for (const candidate of candidates) {
    for (const rule of DESTRUCTIVE_RULES) {
      const match = candidate.match(rule.pattern);
      if (match) {
        return {
          isDestructive: true,
          title: rule.title,
          warning: rule.getWarning(match),
          impactLevel: rule.impactLevel,
          targetEntity: rule.getTarget ? rule.getTarget(match) : undefined,
          requireDoubleConfirm: rule.requireDoubleConfirm,
        };
      }
    }
  }

  return {
    isDestructive: false,
    title: '',
    warning: '',
    impactLevel: 'HIGH',
  };
}

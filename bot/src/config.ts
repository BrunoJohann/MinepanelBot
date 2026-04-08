import path from 'node:path';

export interface AppConfig {
  discordToken: string;
  discordClientId: string;
  discordGuildId: string;
  minepanelUrl: string;
  minepanelUsername: string;
  minepanelPassword: string;
  maxRunningServers: number;
  botDataDir: string;
  permissionsFilePath: string;
  auditLogFilePath: string;
}

function readRequired(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return fallback;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer`);
  }

  return parsed;
}

export function loadConfig(): AppConfig {
  const botDataDir = process.env.BOT_DATA_DIR?.trim() || '/app/data';

  return {
    discordToken: readRequired('DISCORD_TOKEN'),
    discordClientId: readRequired('DISCORD_CLIENT_ID'),
    discordGuildId: readRequired('DISCORD_GUILD_ID'),
    minepanelUrl: readRequired('MINEPANEL_URL').replace(/\/+$/, ''),
    minepanelUsername: readRequired('MINEPANEL_USERNAME'),
    minepanelPassword: readRequired('MINEPANEL_PASSWORD'),
    maxRunningServers: readPositiveInt('MAX_RUNNING_SERVERS', 2),
    botDataDir,
    permissionsFilePath: path.join(botDataDir, 'permissions.json'),
    auditLogFilePath: path.join(botDataDir, 'actions.log'),
  };
}

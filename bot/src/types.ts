import type {
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';

import type { AuditLogService } from './services/audit-log.js';
import type { MinepanelClient } from './services/minepanel-client.js';
import type { PermissionsStore } from './services/permissions-store.js';
import type { AppConfig } from './config.js';

export interface CommandServices {
  config: AppConfig;
  minepanel: MinepanelClient;
  permissions: PermissionsStore;
  auditLog: AuditLogService;
}

export interface CommandContext {
  interaction: ChatInputCommandInteraction<CacheType>;
  services: CommandServices;
}

export interface BotCommand {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody;
  execute(context: CommandContext): Promise<void>;
  autocomplete?(interaction: AutocompleteInteraction, services: CommandServices): Promise<void>;
}

export interface PermissionState {
  allowedUsers: string[];
  allowedRoles: string[];
}

export interface MinepanelServerListItem {
  id: string;
  serverName: string;
  motd: string;
  port: string;
  serverType: string;
  active: boolean;
}

export interface MinepanelServerConfig extends MinepanelServerListItem {
  edition?: 'JAVA' | 'BEDROCK';
  enableRcon?: boolean;
  rconPort?: string;
  rconPassword?: string;
  proxyHostname?: string;
  useProxy?: boolean;
}

export type MinepanelServerStatus = 'running' | 'stopped' | 'starting' | 'not_found';

export interface MinepanelServerInfo {
  exists: boolean;
  status: MinepanelServerStatus;
  dockerComposeExists?: boolean;
  mcDataExists?: boolean;
  worldSize?: number;
  lastUpdated?: string | null;
  worldSizeFormatted?: string;
  error?: string;
}

export interface MinepanelServerResource {
  status: MinepanelServerStatus;
  cpuUsage: string;
  memoryUsage: string;
  memoryLimit: string;
  cpuLimit?: string;
  memoryConfigLimit?: string;
}

export interface MinepanelPlayersResponse {
  online: number;
  max: number;
  players: string[];
  supportsRcon: boolean;
}

export interface ServerListView {
  id: string;
  name: string;
  status: MinepanelServerStatus;
  playerCount: string;
  connectionUrl: string;
}

export type MemberLike = GuildMember | ChatInputCommandInteraction['member'];

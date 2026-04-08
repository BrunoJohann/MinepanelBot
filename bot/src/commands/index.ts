import type { BotCommand } from '../types.js';
import { permissionCommand } from './permission.command.js';
import { serverCommand } from './server.command.js';
import { serversCommand } from './servers.command.js';

export const commands: BotCommand[] = [serversCommand, serverCommand, permissionCommand];

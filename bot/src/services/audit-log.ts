import fs from 'node:fs/promises';
import path from 'node:path';

export interface AuditLogEntry {
  command: string;
  outcome: 'success' | 'denied' | 'failed';
  userId: string;
  guildId: string | null;
  channelId: string | null;
  serverId?: string;
  details?: string;
}

export class AuditLogService {
  constructor(private readonly filePath: string) {}

  async init(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  async log(entry: AuditLogEntry): Promise<void> {
    const payload = {
      timestamp: new Date().toISOString(),
      ...entry,
    };

    console.log(JSON.stringify(payload));
    await fs.appendFile(this.filePath, `${JSON.stringify(payload)}\n`, 'utf8');
  }
}

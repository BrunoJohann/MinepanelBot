import fs from 'node:fs/promises';
import path from 'node:path';

import type { PermissionState } from '../types.js';

const DEFAULT_STATE: PermissionState = {
  allowedUsers: [],
  allowedRoles: [],
};

export class PermissionsStore {
  constructor(private readonly filePath: string) {}

  async init(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });

    try {
      await fs.access(this.filePath);
    } catch {
      await this.writeState(DEFAULT_STATE);
    }
  }

  async getState(): Promise<PermissionState> {
    await this.init();

    const content = await fs.readFile(this.filePath, 'utf8');
    const parsed = JSON.parse(content) as Partial<PermissionState>;

    return {
      allowedUsers: Array.isArray(parsed.allowedUsers) ? [...new Set(parsed.allowedUsers.map(String))] : [],
      allowedRoles: Array.isArray(parsed.allowedRoles) ? [...new Set(parsed.allowedRoles.map(String))] : [],
    };
  }

  async addUser(userId: string): Promise<void> {
    const state = await this.getState();
    state.allowedUsers = [...new Set([...state.allowedUsers, userId])];
    await this.writeState(state);
  }

  async removeUser(userId: string): Promise<void> {
    const state = await this.getState();
    state.allowedUsers = state.allowedUsers.filter((value) => value !== userId);
    await this.writeState(state);
  }

  async addRole(roleId: string): Promise<void> {
    const state = await this.getState();
    state.allowedRoles = [...new Set([...state.allowedRoles, roleId])];
    await this.writeState(state);
  }

  async removeRole(roleId: string): Promise<void> {
    const state = await this.getState();
    state.allowedRoles = state.allowedRoles.filter((value) => value !== roleId);
    await this.writeState(state);
  }

  private async writeState(state: PermissionState): Promise<void> {
    const tempPath = `${this.filePath}.tmp`;
    const content = `${JSON.stringify(state, null, 2)}\n`;

    await fs.writeFile(tempPath, content, 'utf8');
    await fs.rename(tempPath, this.filePath);
  }
}

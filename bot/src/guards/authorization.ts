import { GuildMember, PermissionFlagsBits } from 'discord.js';

import type { ChatInputCommandInteraction, Role } from 'discord.js';

import type { PermissionsStore } from '../services/permissions-store.js';

function getMemberRoleIds(member: ChatInputCommandInteraction['member']): string[] {
  if (!member) {
    return [];
  }

  if (member instanceof GuildMember) {
    return member.roles.cache.map((role: Role) => role.id);
  }

  const roles = member.roles;
  if (Array.isArray(roles)) {
    return roles;
  }

  return [];
}

export function isDiscordAdmin(interaction: ChatInputCommandInteraction): boolean {
  return Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.Administrator));
}

export async function canManagePermissions(interaction: ChatInputCommandInteraction): Promise<boolean> {
  return isDiscordAdmin(interaction);
}

export async function canRunServerCommand(
  interaction: ChatInputCommandInteraction,
  permissionsStore: PermissionsStore,
): Promise<boolean> {
  if (isDiscordAdmin(interaction)) {
    return true;
  }

  const state = await permissionsStore.getState();
  const userId = interaction.user.id;
  if (state.allowedUsers.includes(userId)) {
    return true;
  }

  const roleIds = getMemberRoleIds(interaction.member);
  return roleIds.some((roleId) => state.allowedRoles.includes(roleId));
}

import type {
  MinepanelPlayersResponse,
  MinepanelServerConfig,
  MinepanelServerInfo,
  MinepanelServerListItem,
  MinepanelServerResource,
  MinepanelServerStatus,
} from '../types.js';

interface LoginResponse {
  username: string;
  expires_in: number;
}

function extractCookieValue(cookie: string, name: string): string | null {
  const prefix = `${name}=`;
  const target = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));

  return target ? target.slice(prefix.length) : null;
}

export class MinepanelClient {
  private accessToken: string | null = null;
  private accessTokenExpiresAt = 0;

  constructor(
    private readonly baseUrl: string,
    private readonly username: string,
    private readonly password: string,
  ) {}

  async listServers(): Promise<MinepanelServerListItem[]> {
    return this.request('/servers');
  }

  async getAllStatuses(): Promise<Record<string, MinepanelServerStatus>> {
    return this.request('/servers/all-status');
  }

  async getAllResources(): Promise<Record<string, MinepanelServerResource>> {
    return this.request('/servers/all-resources');
  }

  async getServerConfig(serverId: string): Promise<MinepanelServerConfig> {
    return this.request(`/servers/${encodeURIComponent(serverId)}`);
  }

  async getServerStatus(serverId: string): Promise<{ status: MinepanelServerStatus }> {
    return this.request(`/servers/${encodeURIComponent(serverId)}/status`);
  }

  async getServerInfo(serverId: string): Promise<MinepanelServerInfo> {
    return this.request(`/servers/${encodeURIComponent(serverId)}/info`);
  }

  async startServer(serverId: string): Promise<{ success: boolean; message: string }> {
    return this.request(`/servers/${encodeURIComponent(serverId)}/start`, { method: 'POST' });
  }

  async stopServer(serverId: string): Promise<{ success: boolean; message: string }> {
    return this.request(`/servers/${encodeURIComponent(serverId)}/stop`, { method: 'POST' });
  }

  async restartServer(serverId: string): Promise<{ success: boolean; message: string }> {
    return this.request(`/servers/${encodeURIComponent(serverId)}/restart`, { method: 'POST' });
  }

  async getOnlinePlayers(serverId: string, rconPort: string, rconPassword?: string): Promise<MinepanelPlayersResponse> {
    return this.request(`/servers/${encodeURIComponent(serverId)}/players/online`, {
      method: 'POST',
      body: JSON.stringify({
        rconPort,
        ...(rconPassword ? { rconPassword } : {}),
      }),
    });
  }

  async getProxyHostname(serverId: string): Promise<string | null> {
    try {
      const data = await this.request<{ hostname: string | null }>(`/proxy/server/${encodeURIComponent(serverId)}/hostname`);
      return data.hostname || null;
    } catch {
      return null;
    }
  }

  private async request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const token = await this.getAccessToken();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');

    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (response.status === 401 && retry) {
      this.accessToken = null;
      this.accessTokenExpiresAt = 0;
      return this.request<T>(path, init, false);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Minepanel request failed (${response.status}): ${errorText || response.statusText}`);
    }

    return (await response.json()) as T;
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.accessTokenExpiresAt) {
      return this.accessToken;
    }

    const response = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        username: this.username,
        password: this.password,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Minepanel login failed (${response.status}): ${errorText || response.statusText}`);
    }

    const body = (await response.json()) as LoginResponse;
    const cookieHeaders = this.getSetCookies(response);
    const accessToken = cookieHeaders
      .map((cookie) => extractCookieValue(cookie, 'access_token'))
      .find((value): value is string => Boolean(value));

    if (!accessToken) {
      throw new Error('Minepanel login succeeded but no access token cookie was returned');
    }

    this.accessToken = accessToken;
    this.accessTokenExpiresAt = Date.now() + Math.max(body.expires_in - 30, 30) * 1000;

    return accessToken;
  }

  private getSetCookies(response: Response): string[] {
    const headers = response.headers as Headers & {
      getSetCookie?: () => string[];
    };

    if (typeof headers.getSetCookie === 'function') {
      return headers.getSetCookie();
    }

    const raw = response.headers.get('set-cookie');
    return raw ? [raw] : [];
  }
}

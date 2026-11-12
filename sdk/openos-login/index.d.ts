export declare const DEFAULT_AUTHORIZE_URL: string
export declare const DEFAULT_ENDPOINT: string

export interface LoginOptions {
  clientId: string
  redirectUri: string
  scope?: string
  state?: string
  authorize?: string
}

export interface ButtonOptions extends LoginOptions {
  theme?: 'dark' | 'light'
  lang?: 'en' | 'de'
}

export interface TokenResponse {
  access_token: string
  id_token: string
  token_type: 'Bearer'
  expires_in: number
}

export interface UserInfo {
  sub: string
  client_id: string
  scope: string
  iss: string
}

export interface IdTokenClaims {
  sub: string
  iss: string
  aud: string
  iat: number
  exp: number
  scope?: string
}

export declare function authorizeUrl(opts: LoginOptions): string
export declare function login(opts: LoginOptions): void
export declare function renderButton(container: HTMLElement, opts: ButtonOptions): HTMLAnchorElement
export declare function parseCallback(url?: string): { code: string; state: string } | { error: string } | null
export declare function exchangeCode(opts: {
  code: string
  clientId: string
  clientSecret: string
  endpoint?: string
  fetchImpl?: typeof fetch
}): Promise<TokenResponse>
export declare function fetchUserInfo(
  accessToken: string,
  opts?: { endpoint?: string; fetchImpl?: typeof fetch },
): Promise<UserInfo>
export declare function verifyIdToken(
  idToken: string,
  opts?: { endpoint?: string; audience?: string; issuer?: string; fetchImpl?: typeof fetch },
): Promise<IdTokenClaims>

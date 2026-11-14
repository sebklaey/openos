export declare const DEFAULT_AUTHORIZE_URL: string
export declare const DEFAULT_ENDPOINT: string
export declare const MARK_SVG: string

export interface LoginOptions {
  clientId: string
  redirectUri: string
  scope?: string
  state?: string
  authorize?: string
}

export interface ButtonOptions extends Partial<LoginOptions> {
  theme?: 'dark' | 'light'
  lang?: 'en' | 'de'
  /** Custom label, e.g. "Login with OpenOS — live". */
  label?: string
  disabled?: boolean
  busy?: boolean
  /** Integrated mode: render a <button> running this handler instead of a redirect <a>. */
  onClick?: (ev: Event) => void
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

export interface IdentitySession {
  access_token: string
  token_type: 'Bearer'
  expires_in: number
  account_id: string
}

export interface AccountStatus {
  accountId: string
  handle: string | null
  balance: number
  ledgerHead: string
  ledgerEntries: number
  usageCount: number
  licenses: Array<any>
  activeLicense: any | null
}

/** One login, two ways in — both resolve to the SAME account. */
export declare function signIn(opts: {
  handle?: string
  proof?: { classification: string } | null
  signChallenge?: (message: string) => Promise<string>
  accountKey?: string
  endpoint?: string
  fetchImpl?: typeof fetch
}): Promise<
  | { kind: 'account_key'; status: AccountStatus }
  | { kind: 'edna_id'; session: IdentitySession }
>

/** EDNA ID motion login: device key signs a timestamped challenge after live human proof. */
export declare function sessionLogin(opts: {
  handle: string
  proof: { classification: string }
  ts: number
  signature: string
  endpoint?: string
  fetchImpl?: typeof fetch
}): Promise<IdentitySession>

/** Customer account key login (edna2_…, given once at Genesis). */
export declare function accountKeyLogin(
  accountKey: string,
  opts?: { endpoint?: string; fetchImpl?: typeof fetch },
): Promise<AccountStatus>

export declare function authorizeUrl(opts: LoginOptions): string
export declare function login(opts: LoginOptions): void
export declare function renderButton(container: HTMLElement, opts: ButtonOptions): HTMLAnchorElement | HTMLButtonElement

export interface LoginOverlayOptions {
  lang?: 'en' | 'de'
  /** Live human proof from the host engine (classification + confidence). */
  getProof?: () => { classification?: string; confidence?: number } | null
  /** Called with the entered handle/account key; resolve → overlay closes, throw → error shows. */
  onLogin: (input: { handle: string; accountKey: string }) => Promise<void>
  onClose?: () => void
}

/** Open the official Login-with-OpenOS overlay — the SDK's own sign-in UI. Returns a handle with close(). */
export declare function openLogin(opts: LoginOverlayOptions): { close: () => void }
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

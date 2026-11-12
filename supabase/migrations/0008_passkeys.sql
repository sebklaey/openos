-- 0008: Passkey (WebAuthn) support for EDNA ID device login.
-- Passkeys live in the OS keychain / secure enclave (Touch ID, Face ID,
-- Android biometrics) and survive PWA deletion / cache clears. They are stored
-- alongside device keys with kind='passkey' + the WebAuthn credential id.
alter table edna_linked_devices
  add column if not exists kind text not null default 'device_key',
  add column if not exists credential_id text;

create unique index if not exists edna_linked_devices_passkey_uidx
  on edna_linked_devices (account_id, credential_id)
  where kind = 'passkey';

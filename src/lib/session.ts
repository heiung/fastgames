const SESSION_PLAYER_ID_KEY = 'fastgames_tab_player_id';
const PROFILE_NAME_KEY = 'fastgames_player_name';
const SFX_MUTED_KEY = 'fastgames_sfx_muted';

export function getTabPlayerId(): string {
  let existing = sessionStorage.getItem(SESSION_PLAYER_ID_KEY);
  if (!existing) {
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    existing = `PLR_${Date.now().toString(36).toUpperCase()}_${rand}`;
    sessionStorage.setItem(SESSION_PLAYER_ID_KEY, existing);
  }
  return existing;
}

export function getSavedPlayerName(): string {
  const tabName = sessionStorage.getItem(PROFILE_NAME_KEY);
  if (tabName && tabName.trim()) return tabName.trim();
  const saved = localStorage.getItem(PROFILE_NAME_KEY);
  if (saved && saved.trim()) return saved.trim();
  const suffix = getTabPlayerId().slice(-4);
  return `Khách ${suffix}`;
}

export function savePlayerName(name: string): string {
  const clean = name.trim().slice(0, 28) || getSavedPlayerName();
  sessionStorage.setItem(PROFILE_NAME_KEY, clean);
  localStorage.setItem(PROFILE_NAME_KEY, clean);
  return clean;
}

export function getSfxMuted(): boolean {
  return localStorage.getItem(SFX_MUTED_KEY) === 'true';
}

export function setSfxMuted(muted: boolean) {
  localStorage.setItem(SFX_MUTED_KEY, muted ? 'true' : 'false');
}

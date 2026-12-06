import { useState } from 'react';
import { User as UserIcon, Volume2, VolumeX, WifiOff, Check, Shield } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';
import { AuthDialog } from './AuthDialog';
import { BrandLogo } from './BrandLogo';
import { getSfxMuted, setSfxMuted } from '@/lib/session';

interface HeaderProps {
  playerName: string;
  onUpdateName: (name: string) => void;
  authUser: User | null;
  isAdmin?: boolean;
  isAdminPage?: boolean;
  onOpenAdmin?: () => void;
  connected: boolean;
  onGoHome: () => void;
  authDialogOpen?: boolean;
  onAuthDialogOpenChange?: (open: boolean) => void;
}

export function Header({
  playerName,
  onUpdateName,
  authUser,
  isAdmin = false,
  isAdminPage = false,
  onOpenAdmin,
  connected,
  onGoHome,
  authDialogOpen,
  onAuthDialogOpenChange,
}: HeaderProps) {
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState(playerName);
  const [sfxMuted, setMutedState] = useState(getSfxMuted);

  const toggleSfx = () => {
    const next = !sfxMuted;
    setMutedState(next);
    setSfxMuted(next);
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateName(draftName);
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md shadow-[0_2px_12px_-4px_rgba(15,23,42,0.08)] transition-shadow">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <button
          type="button"
          onClick={onGoHome}
          className="flex shrink-0 items-center gap-2 sm:gap-2.5 text-left group cursor-pointer"
        >
          <BrandLogo
            variant="primary"
            size={34}
            className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6"
          />
          <span className="text-[15px] sm:text-lg font-extrabold tracking-tight text-[#0f172a] group-hover:text-[#DC2626] transition-colors whitespace-nowrap">
            Fast Games
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!connected && (
            <div
              className="flex items-center gap-1.5 rounded-full bg-[#DC2626] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white animate-pulse"
              aria-live="polite"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đang kết nối lại...</span>
            </div>
          )}

          <Button
            variant="outline"
            size="icon"
            onClick={toggleSfx}
            aria-label={sfxMuted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
            title={sfxMuted ? 'Bật âm thanh bàn cờ' : 'Tắt âm thanh bàn cờ'}
            className="min-h-[38px] h-9 w-9 sm:h-10 sm:w-10"
          >
            <span key={String(sfxMuted)} className="inline-flex animate-fg-pop">
              {sfxMuted ? (
                <VolumeX className="h-4 w-4 text-[#64748b]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#DC2626]" />
              )}
            </span>
          </Button>

          {isAdmin && onOpenAdmin && (
            <Button
              variant={isAdminPage ? 'primary' : 'outline'}
              size="sm"
              onClick={onOpenAdmin}
              aria-label="Quản trị hệ thống"
              title="Bảng điều khiển Quản trị"
              className="min-h-[38px] h-9 w-9 sm:h-10 sm:w-auto px-0 sm:px-3"
            >
              <Shield className={`h-4 w-4 ${isAdminPage ? 'text-white' : 'text-[#DC2626]'}`} />
              <span className="hidden sm:inline">Quản trị</span>
            </Button>
          )}

          <AuthDialog
            user={authUser}
            currentDisplayName={playerName}
            onDisplayNameSynced={onUpdateName}
            open={authDialogOpen}
            onOpenChange={onAuthDialogOpenChange}
          />

          <Dialog
            open={open}
            onOpenChange={(v) => {
              setDraftName(playerName);
              setOpen(v);
            }}
          >
            <DialogTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[38px] h-9 sm:h-10 px-2 sm:px-3"
                title={authUser ? 'Đổi tên hiển thị' : 'Đang chơi ẩn danh — nhấn để đổi tên hiển thị'}
              >
                <UserIcon className="h-4 w-4 shrink-0 text-[#DC2626]" />
                <span className="max-w-[46px] min-[375px]:max-w-[76px] sm:max-w-[120px] truncate">{playerName}</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Đổi tên hiển thị</DialogTitle>
              <DialogDescription>
                Tên này hiển thị với bạn bè trong phòng chơi và bảng xếp hạng.
              </DialogDescription>
              <form onSubmit={handleSaveName} className="mt-4 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="profile-name-input"
                    className="text-xs font-semibold uppercase tracking-wider text-[#64748b]"
                  >
                    Biệt danh người chơi
                  </label>
                  <Input
                    id="profile-name-input"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={28}
                    placeholder="Nhập tên của bạn..."
                    required
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Hủy
                  </Button>
                  <Button type="submit" variant="primary">
                    <Check className="h-4 w-4" />
                    Lưu tên
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}

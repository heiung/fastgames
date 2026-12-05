import { useState } from 'react';
import { AlertCircle, CheckCircle2, LogIn, LogOut, ShieldCheck, UserPlus } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getTabPlayerId } from '@/lib/session';
import { logSystemEvent } from '@/lib/adminService';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

interface AuthDialogProps {
  user: User | null;
  currentDisplayName: string;
  onDisplayNameSynced: (name: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function getAuthRedirectUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:3100/';
  const { origin, pathname } = window.location;
  if (/^\/room\/[A-Za-z0-9-]+$/.test(pathname)) {
    return `${origin}${pathname}`;
  }
  return `${origin}/`;
}

export function AuthDialog({
  user,
  currentDisplayName,
  onDisplayNameSynced,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AuthDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(currentDisplayName);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [canResend, setCanResend] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
    setNotice(null);
    setCanResend(false);
  };

  const handleResendConfirmation = async () => {
    if (!supabase || !isSupabaseConfigured) {
      setError('Chế độ chạy cục bộ chưa cấu hình máy chủ tài khoản.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;
    setResending(true);
    setError(null);
    const { error: err } = await supabase.auth.resend({
      type: 'signup',
      email: trimmedEmail,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
      },
    });
    setResending(false);
    if (err) {
      setError(err.message);
      return;
    }
    setNotice('Đã gửi lại email xác nhận tới hộp thư của bạn.');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase || !isSupabaseConfigured) {
      setError('Chế độ chạy cục bộ chưa cấu hình máy chủ tài khoản. Bạn có thể chơi đầy đủ cả 19 trò chơi mà không cần đăng nhập.');
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (err) {
      if (err.message.toLowerCase().includes('email not confirmed')) {
        setError('Email của bạn chưa được xác nhận. Hãy kiểm tra hộp thư hoặc nhấn gửi lại email xác nhận.');
        setCanResend(true);
      } else {
        setError(
          err.message.includes('Invalid login')
            ? 'Email hoặc mật khẩu chưa chính xác.'
            : err.message
        );
      }
      return;
    }
    const cleanEmail = email.trim();
    void logSystemEvent({
      eventType: 'AUTH_LOGIN',
      actorSessionId: getTabPlayerId(),
      actorName: currentDisplayName || cleanEmail.split('@')[0] || 'Thành viên',
      message: `Đăng nhập tài khoản ${cleanEmail}`,
    });
    setOpen(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase || !isSupabaseConfigured) {
      setError('Chế độ chạy cục bộ chưa cấu hình máy chủ tài khoản. Bạn có thể chơi đầy đủ cả 19 trò chơi mà không cần đăng nhập.');
      return;
    }
    const cleanName = displayName.trim().slice(0, 28);
    if (!cleanName) {
      setError('Vui lòng nhập tên hiển thị.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    setLoading(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: { display_name: cleanName },
      },
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    onDisplayNameSynced(cleanName);
    void logSystemEvent({
      eventType: 'AUTH_SIGNUP',
      actorSessionId: getTabPlayerId(),
      actorName: cleanName,
      message: `Đăng ký tài khoản mới ${email.trim()}`,
    });
    if (data.session) {
      setOpen(false);
    } else {
      setCanResend(true);
      setNotice('Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản.');
    }
  };

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        resetMessages();
        setDisplayName(currentDisplayName);
        setOpen(v);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant={user ? 'primary' : 'outline'}
          size="sm"
          aria-label={user ? 'Tài khoản' : 'Đăng nhập'}
          className="min-h-[38px] h-9 w-9 sm:h-10 sm:w-auto px-0 sm:px-3"
        >
          {user ? (
            <>
              <ShieldCheck className="h-4 w-4 text-white" />
              <span className="hidden sm:inline">Tài khoản</span>
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4 text-[#DC2626]" />
              <span className="hidden sm:inline">Đăng nhập</span>
            </>
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-md">
        {user ? (
          <div className="flex flex-col gap-4">
            <DialogTitle>Tài khoản đã liên kết</DialogTitle>
            <DialogDescription>
              Kết quả thắng/thua và điểm Elo của bạn được đồng bộ vào hồ sơ cá nhân.
            </DialogDescription>

            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-col gap-1.5 text-sm">
              <span className="text-xs text-[#B91C1C] font-semibold">Email tài khoản</span>
              <span className="font-bold text-[#171717] break-all">{user.email}</span>
              <span className="text-xs text-[#737373] mt-1">
                Tên hiển thị: <strong className="text-[#171717]">{currentDisplayName}</strong>
              </span>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Đóng
              </Button>
              <Button variant="destructive" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
                Đăng xuất
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <DialogTitle>Tài khoản Fast Games</DialogTitle>
            <DialogDescription>
              Bạn đang chơi ẩn danh (Anonymous) không cần tài khoản. Đăng nhập khi cần lưu lịch sử chơi và điểm Elo.
            </DialogDescription>

            <Tabs defaultValue="signin" className="mt-4" onValueChange={resetMessages}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">
                  <LogIn className="h-3.5 w-3.5" />
                  Đăng nhập
                </TabsTrigger>
                <TabsTrigger value="signup">
                  <UserPlus className="h-3.5 w-3.5" />
                  Đăng ký
                </TabsTrigger>
              </TabsList>

              <TabsContent value="signin" className="mt-4">
                <form onSubmit={handleSignIn} className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-signin-email" className="text-xs font-semibold text-[#737373]">
                      Email
                    </label>
                    <Input
                      id="auth-signin-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ban@example.com"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-signin-pass" className="text-xs font-semibold text-[#737373]">
                      Mật khẩu
                    </label>
                    <Input
                      id="auth-signin-pass"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                      <span>{error}</span>
                    </div>
                  )}

                  {notice && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{notice}</span>
                    </div>
                  )}

                  <Button type="submit" variant="primary" disabled={loading} className="mt-1">
                    {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  </Button>

                  {canResend && email.trim() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resending}
                      onClick={handleResendConfirmation}
                    >
                      {resending ? 'Đang gửi lại...' : 'Gửi lại email xác nhận'}
                    </Button>
                  )}
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-4">
                <form onSubmit={handleSignUp} className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-signup-name" className="text-xs font-semibold text-[#737373]">
                      Tên hiển thị trong game
                    </label>
                    <Input
                      id="auth-signup-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={28}
                      placeholder="VD: KienTuongVN"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-signup-email" className="text-xs font-semibold text-[#737373]">
                      Email
                    </label>
                    <Input
                      id="auth-signup-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ban@example.com"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-signup-pass" className="text-xs font-semibold text-[#737373]">
                      Mật khẩu (tối thiểu 6 ký tự)
                    </label>
                    <Input
                      id="auth-signup-pass"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      minLength={6}
                      required
                    />
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                      <span>{error}</span>
                    </div>
                  )}

                  {notice && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{notice}</span>
                    </div>
                  )}

                  <Button type="submit" variant="primary" disabled={loading} className="mt-1">
                    {loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản miễn phí'}
                  </Button>

                  {canResend && email.trim() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={resending}
                      onClick={handleResendConfirmation}
                    >
                      {resending ? 'Đang gửi lại...' : 'Gửi lại email xác nhận'}
                    </Button>
                  )}
                </form>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

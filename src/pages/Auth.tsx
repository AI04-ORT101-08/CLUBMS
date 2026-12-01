import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable/index';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import miraiLogo from '@/assets/mirai-logo.jpg';

import { ForgotPasswordDialog } from '@/components/ForgotPasswordDialog';
import { useLanguage } from '@/contexts/LanguageContext';
import { t } from '@/lib/i18n';

import { FancySpinner } from "@/components/FancySpinner";
const Auth = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const navigate = useNavigate();
  const { signIn, signOut } = useAuth();
  const { toast } = useToast();
  const { language: lang } = useLanguage();
  const T = (key: string) => t(key, lang);

  // Sau khi quay lại từ Google OAuth, kiểm tra vai trò rồi điều hướng
  useEffect(() => {
    let cancelled = false;
    const checkOAuthReturn = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || cancelled) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data: roleRow } = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
      const role = roleRow?.role as string | undefined;
      if (!role || role === 'external') {
        await signOut();
        if (!cancelled) {
          toast({ title: T('auth.googleFailed'), description: T('auth.notClubMember'), variant: 'destructive' });
        }
        return;
      }
      if (!cancelled) {
        toast({ title: T('auth.loginSuccess'), description: T('auth.welcomeBack') });
        navigate('/admin', { replace: true });
      }
    };
    checkOAuthReturn();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth('google', {
        redirect_uri: window.location.origin + '/auth',
      });
      if (result.error) throw result.error;
    } catch (err: any) {
      toast({ title: T('auth.googleFailed'), description: err.message, variant: 'destructive' });
      setGoogleLoading(false);
    }
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const normalizedEmail = email.toLowerCase().trim();
      const { error } = await signIn(normalizedEmail, password);
      if (error) throw error;
      toast({
        title: T('auth.loginSuccess'),
        description: T('auth.welcomeBack')
      });
      navigate('/admin');
    } catch (error: any) {
      console.error('Login error:', error);
      toast({
        title: T('misc.error'),
        description: error.message === 'Invalid login credentials'
          ? T('auth.invalidCredentials')
          : (error?.message && error.message !== '{}' ? error.message : 'Hệ thống đang quá tải, không kết nối được máy chủ. Vui lòng thử lại sau ít phút.'),
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 overflow-hidden">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate('/')}
        className="absolute top-4 left-4 z-20 text-foreground hover:bg-accent"
      >
        <ArrowLeft className="h-5 w-5" />
      </Button>
      <Card className="w-full max-w-md border-primary/20 shadow-[var(--shadow-soft)]">
        <CardHeader className="space-y-4">
          <div className="flex justify-center">
            <img src={miraiLogo} alt="Mirai JC Logo" className="h-20 w-20 rounded-full object-cover" />
          </div>
          <div className="text-center">
            <CardTitle className="text-2xl text-foreground">
              {T('auth.login')}
            </CardTitle>
            <CardDescription>
              {T('auth.loginSystem')}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="example@miraijc.com" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{T('auth.password')}</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder={T('auth.passwordPlaceholder')} />
              <p className="text-sm text-muted-foreground">
                {T('auth.passwordDefault')}
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={loading || googleLoading}>
              {loading && <FancySpinner className="mr-2 h-4 w-4" />}
              {T('auth.login')}
            </Button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">{T('auth.orDivider')}</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <Button type="button" variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={loading || googleLoading}>
              {googleLoading && <FancySpinner className="mr-2 h-4 w-4" />}
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.91l3.66-2.85z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
              </svg>
              {T('auth.googleLogin')}
            </Button>

            <div className="flex flex-col gap-2 text-center text-sm">
              <button type="button" onClick={() => setForgotPasswordOpen(true)} className="text-primary hover:underline">
                {T('auth.forgotPassword')}
              </button>
              <button type="button" onClick={() => navigate('/register')} className="text-primary hover:underline">
                {T('auth.registerClub')}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ForgotPasswordDialog open={forgotPasswordOpen} onOpenChange={setForgotPasswordOpen} />
    </div>
  );
};
export default Auth;

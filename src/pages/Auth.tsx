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
          : error.message || T('reg.genericError'),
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

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <FancySpinner className="mr-2 h-4 w-4" />}
              {T('auth.login')}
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

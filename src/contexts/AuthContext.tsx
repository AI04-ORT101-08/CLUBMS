import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

type UserRole = 'superadmin' | 'admin' | 'department_leader' | 'user' | 'external' | 'tenant_admin';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userRole: UserRole | null;
  userProfile: { avatar_url?: string | null; full_name?: string | null } | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, registrationCode: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isDepartmentLeader: boolean;
  isTenantAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [userProfile, setUserProfile] = useState<{ avatar_url?: string | null; full_name?: string | null } | null>(null);
  const [loading, setLoading] = useState(true);

  const checkTenantAccess = async (userId: string) => {
    // If the user owns a tenant, enforce is_active + expires_at
    const { data: tenant } = await supabase
      .from('tenants')
      .select('id, name, is_active, expires_at')
      .eq('owner_user_id', userId)
      .maybeSingle();
    if (!tenant) return true;
    const expired = !tenant.is_active || (tenant.expires_at && new Date(tenant.expires_at) < new Date());
    if (expired) {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
      setUserRole(null);
      setUserProfile(null);
      toast.error('Tài khoản đã hết hạn hoặc bị vô hiệu hóa. Vui lòng liên hệ MiraiJC để gia hạn.');
      return false;
    }
    return true;
  };

  const fetchUserRole = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) throw error;
      setUserRole((data?.role as UserRole) ?? 'external');
    } catch (error) {
      console.error('Error fetching user role:', error);
      // Keep the previous role on transient network errors to avoid kicking users out
      setUserRole((prev) => prev ?? 'external');
    }
  };

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('avatar_url, full_name')
        .eq('id', userId)
        .single();

      if (error) throw error;
      setUserProfile(data);
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  const refreshProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await fetchUserProfile(user.id);
    }
  };

  useEffect(() => {
    let initialLoadDone = false;
    let loadedUserId: string | null = null;
    let loadPromise: Promise<void> = Promise.resolve();

    const finishInitialLoad = () => {
      if (!initialLoadDone) {
        initialLoadDone = true;
        setLoading(false);
      }
    };

    const loadUserState = async (currentUser: User) => {
      // Avoid re-fetching on token refresh / tab focus for the same user
      if (loadedUserId === currentUser.id) return loadPromise;
      loadedUserId = currentUser.id;
      loadPromise = (async () => {
        const ok = await checkTenantAccess(currentUser.id);
        if (!ok) { loadedUserId = null; return; }
        await Promise.all([
          fetchUserRole(currentUser.id),
          fetchUserProfile(currentUser.id),
        ]);
      })();
      return loadPromise;
    };

    // Set up auth state listener (no awaits inside the callback)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        const currentUser = session?.user ?? null;
        setUser(currentUser);

        if (currentUser) {
          if (event === 'USER_UPDATED') loadedUserId = null;
          setTimeout(() => {
            void loadUserState(currentUser).finally(finishInitialLoad);
          }, 0);
        } else if (event === 'SIGNED_OUT') {
          loadedUserId = null;
          setUserRole(null);
          setUserProfile(null);
          finishInitialLoad();
        } else {
          finishInitialLoad();
        }
      }
    );

    // Check for existing session
    void (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        setSession(session);
        const currentUser = session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          await loadUserState(currentUser);
        }
      } finally {
        finishInitialLoad();
      }
    })();

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      
      if (data.user) {
        const ok = await checkTenantAccess(data.user.id);
        if (!ok) return { error: new Error('Tài khoản đã hết hạn') };
        await fetchUserRole(data.user.id);
        await fetchUserProfile(data.user.id);
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signUp = async (email: string, password: string, fullName: string, registrationCode: string) => {
    try {
      // Verify registration code via edge function
      const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-registration-code', {
        body: { code: registrationCode }
      });

      if (verifyError || !verifyData?.valid) {
        throw new Error('Mã xác thực không hợp lệ hoặc đã hết hạn');
      }

      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName,
          }
        }
      });

      if (error) throw error;

      // Assign default user role
      if (data.user) {
        const { error: roleError } = await supabase
          .from('user_roles')
          .insert({ user_id: data.user.id, role: 'user' });

        if (roleError) {
          console.error('Error assigning role:', roleError);
        }
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setUserRole(null);
    setUserProfile(null);
  };

  const value = {
    user,
    session,
    userRole,
    userProfile,
    loading,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    isSuperAdmin: userRole === 'superadmin',
    isAdmin: userRole === 'admin' || userRole === 'superadmin',
    isDepartmentLeader: userRole === 'department_leader',
    isTenantAdmin: userRole === 'tenant_admin',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navigation from '@/components/Navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Loader2, Mail, Phone, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface DepartmentMember {
  id: string;
  name: string;
  mssv: string;
  khoa: string | null;
  email: string | null;
  phone: string | null;
  avatar_url?: string | null;
  isLeader?: boolean;
}

export default function MyDepartment() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState<DepartmentMember[]>([]);
  const [department, setDepartment] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchDepartmentMembers();
    }
  }, [user]);

  const fetchDepartmentMembers = async () => {
    try {
      setLoading(true);

      // Get user's email from profiles
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', user?.id)
        .single();

      if (profileError) throw profileError;

      // Get user's department from members table
      const { data: memberData, error: memberError } = await supabase
        .from('members')
        .select('department')
        .eq('email', profile.email)
        .single();

      if (memberError) throw memberError;

      setDepartment(memberData.department);

      // Get all members in the same department
      const { data: departmentMembers, error: membersError } = await supabase
        .from('members')
        .select('*')
        .eq('department', memberData.department)
        .order('name');

      if (membersError) throw membersError;

      // Get avatars and leader status for members with emails
      const memberEmails = departmentMembers?.filter(m => m.email).map(m => m.email) || [];
      let profilesMap: Record<string, { avatar_url: string | null }> = {};
      let leadersMap: Record<string, boolean> = {};

      if (memberEmails.length > 0) {
        // Fetch profiles with avatars
        const { data: profiles } = await supabase
          .from('profiles')
          .select('email, avatar_url, id')
          .in('email', memberEmails);

        profilesMap = profiles?.reduce((acc, p) => {
          acc[p.email.toLowerCase()] = { avatar_url: p.avatar_url };
          return acc;
        }, {} as Record<string, { avatar_url: string | null }>) || {};

        // Fetch department leaders
        const profileIds = profiles?.map(p => p.id) || [];
        const { data: roles } = await supabase
          .from('user_roles')
          .select('user_id, role')
          .in('user_id', profileIds)
          .eq('role', 'department_leader');

        const leaderIds = new Set(roles?.map(r => r.user_id) || []);
        profiles?.forEach(p => {
          if (leaderIds.has(p.id)) {
            leadersMap[p.email.toLowerCase()] = true;
          }
        });
      }

      // Merge data
      const membersWithDetails = departmentMembers?.map(member => ({
        ...member,
        avatar_url: member.email ? profilesMap[member.email.toLowerCase()]?.avatar_url : null,
        isLeader: member.email ? leadersMap[member.email.toLowerCase()] : false,
      })) || [];

      setMembers(membersWithDetails);
    } catch (error) {
      console.error('Error fetching department members:', error);
      toast({
        title: 'Lỗi',
        description: 'Không thể tải danh sách thành viên',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Thành viên ban {department}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Danh sách {members.length} thành viên trong ban của bạn
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((member) => (
            <Card key={member.id} className="border-primary/20 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-medium)] transition-shadow">
              <CardHeader>
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src={member.avatar_url || undefined} alt={member.name} />
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                      {member.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">{member.name}</CardTitle>
                    <div className="flex gap-2 mt-1 flex-wrap">
                      <Badge variant="secondary" className="text-xs">
                        {member.mssv}
                      </Badge>
                      {member.khoa && (
                        <Badge variant="outline" className="text-xs">
                          {member.khoa}
                        </Badge>
                      )}
                      {member.isLeader && (
                        <Badge variant="default" className="text-xs">
                          Trưởng ban
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  {member.email && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate">{member.email}</span>
                    </div>
                  )}
                  {member.phone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="h-4 w-4 flex-shrink-0" />
                      <span>{member.phone}</span>
                    </div>
                  )}
                  {!member.email && !member.phone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-4 w-4 flex-shrink-0" />
                      <span className="text-xs">Chưa có thông tin liên hệ</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {members.length === 0 && (
          <Card className="border-primary/20">
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">
                Không tìm thấy thành viên nào trong ban của bạn
              </p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

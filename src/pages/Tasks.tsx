import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Database } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';
import Navigation from '@/components/Navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';


import { FancySpinner } from "@/components/FancySpinner";
type DepartmentType = Database['public']['Enums']['department_type'];

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: 'pending' | 'in_progress' | 'completed';
  due_date: string | null;
  created_at: string;
  assigned_to: string | null;
  department: string;
  assigned_profile?: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
  } | null;
}

interface Member {
  id: string;
  name: string;
  email: string | null;
}

const Tasks = () => {
  const { user, isDepartmentLeader, isAdmin, isSuperAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentType | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    assignedTo: '',
    department: '' as DepartmentType | 'all' | '',
  });

  // Fetch user's department
  const { data: userProfile } = useQuery({
    queryKey: ['userProfile', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', user?.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: userDepartment } = useQuery({
    queryKey: ['userDepartment', userProfile?.email],
    queryFn: async () => {
      if (!userProfile?.email) return undefined;
      const { data, error } = await supabase
        .from('members')
        .select('department')
        .eq('email', userProfile?.email)
        .maybeSingle();
      if (error) throw error;
      return data?.department as DepartmentType | undefined;
    },
    enabled: !!userProfile?.email,
  });

  // Fetch department members (for department leaders or admins creating tasks)
  const selectedTaskDepartment = (isAdmin || isSuperAdmin) ? newTask.department : userDepartment;
  
  const { data: departmentMembers } = useQuery({
    queryKey: ['departmentMembers', selectedTaskDepartment],
    queryFn: async () => {
      // If "all" is selected, fetch members from all departments
      if (selectedTaskDepartment === 'all') {
        const { data: members, error: membersError } = await supabase
          .from('members')
          .select('email');
        
        if (membersError) throw membersError;
        
        const emails = members?.map(m => m.email).filter(Boolean) || [];
        
        if (emails.length === 0) return [];
        
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('email', emails);
        
        if (profilesError) throw profilesError;
        
        return profiles?.map(p => ({
          id: p.id,
          name: p.full_name || p.email,
          email: p.email,
        })) || [];
      }
      
      if (!selectedTaskDepartment) return [];
      
      // First get members in the department
      const { data: members, error: membersError } = await supabase
        .from('members')
        .select('email')
        .eq('department', selectedTaskDepartment as DepartmentType);
      
      if (membersError) throw membersError;
      
      const emails = members?.map(m => m.email).filter(Boolean) || [];
      
      if (emails.length === 0) return [];
      
      // Then get profiles with those emails
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('email', emails);
      
      if (profilesError) throw profilesError;
      
      return profiles?.map(p => ({
        id: p.id,
        name: p.full_name || p.email,
        email: p.email,
      })) || [];
    },
    enabled: (isDepartmentLeader && !!userDepartment) || ((isAdmin || isSuperAdmin) && !!newTask.department),
  });

  // Fetch tasks
  const { data: tasks, isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select(`
          *,
          assigned_profile:profiles!assigned_to (
            full_name,
            email,
            avatar_url
          )
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as any[];
    },
  });

  // Filter tasks based on selected filters
  const filteredTasks = tasks?.filter((task) => {
    const departmentMatch = selectedDepartment === 'all' || task.department === selectedDepartment;
    const statusMatch = selectedStatus === 'all' || task.status === selectedStatus;
    return departmentMatch && statusMatch;
  });

  // Create task mutation
  const createTaskMutation = useMutation({
    mutationFn: async (taskData: {
      title: string;
      description: string | null;
      assigned_to: string | null;
      department: DepartmentType;
      created_by: string;
      status: string;
    }) => {
      const { data, error } = await supabase
        .from('tasks')
        .insert([taskData])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({
        title: 'Task đã được tạo',
        description: 'Task đã được gửi thành công',
      });
      setIsCreateOpen(false);
      setNewTask({ title: '', description: '', assignedTo: '', department: '' });
    },
    onError: (error) => {
      toast({
        title: 'Lỗi',
        description: 'Không thể tạo task: ' + error.message,
        variant: 'destructive',
      });
    },
  });

  // Update task status mutation
  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({
        title: 'Cập nhật thành công',
        description: 'Trạng thái task đã được cập nhật',
      });
    },
    onError: (error) => {
      toast({
        title: 'Lỗi',
        description: 'Không thể cập nhật: ' + error.message,
        variant: 'destructive',
      });
    },
  });

  // Delete task mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({
        title: 'Đã xóa',
        description: 'Task đã được xóa thành công',
      });
    },
    onError: (error) => {
      toast({
        title: 'Lỗi',
        description: 'Không thể xóa: ' + error.message,
        variant: 'destructive',
      });
    },
  });

  const handleCreateTask = () => {
    // For admins, use selected department; for department leaders, use their department
    const taskDepartment = (isAdmin || isSuperAdmin) 
      ? newTask.department
      : userDepartment;
    
    // If "all" departments selected, we need to handle differently
    // For now, we'll create tasks for each department or use a special flag
    if (taskDepartment === 'all') {
      // When "all" is selected, we need to create the task - but DB requires a specific department
      // So we'll need to create multiple tasks, one for each department
      const departments: DepartmentType[] = ['nhân sự', 'media', 'content', 'tài chính', 'design'];
      
      departments.forEach(dept => {
        createTaskMutation.mutate({
          title: newTask.title,
          description: newTask.description || null,
          assigned_to: newTask.assignedTo === 'all' ? null : newTask.assignedTo || null,
          department: dept,
          created_by: user!.id,
          status: 'in_progress',
        });
      });
      return;
    }
    
    if (!newTask.title || !taskDepartment || !user?.id) return;

    createTaskMutation.mutate({
      title: newTask.title,
      description: newTask.description || null,
      assigned_to: newTask.assignedTo === 'all' ? null : newTask.assignedTo || null,
      department: taskDepartment as DepartmentType,
      created_by: user.id,
      status: 'in_progress',
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'outline'> = {
      pending: 'outline',
      in_progress: 'secondary',
      completed: 'default',
    };
    const labels: Record<string, string> = {
      pending: 'Chưa bắt đầu',
      in_progress: 'Đang thực hiện',
      completed: 'Hoàn thành',
    };
    return (
      <Badge variant={variants[status] || 'default'}>
        {labels[status] || status}
      </Badge>
    );
  };

  const getDepartmentLabel = (dept: DepartmentType) => {
    const labels: Record<DepartmentType, string> = {
      'nhân sự': 'Nhân sự',
      'media': 'Media',
      'content': 'Content',
      'tài chính': 'Tài chính',
      'design': 'Design',
    };
    return labels[dept];
  };

  // Calculate statistics for admin view
  const taskStats = tasks?.reduce((acc, task) => {
    acc.total++;
    acc.byStatus[task.status] = (acc.byStatus[task.status] || 0) + 1;
    acc.byDepartment[task.department] = (acc.byDepartment[task.department] || 0) + 1;
    return acc;
  }, { total: 0, byStatus: {} as Record<string, number>, byDepartment: {} as Record<string, number> });

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col gap-4 mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              Quản lý Task
            </h1>
            {(isDepartmentLeader || isAdmin || isSuperAdmin) && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button className="w-full sm:w-auto">
                  <Plus className="mr-2 h-4 w-4" />
                  Tạo Task Mới
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Tạo Task Mới</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="title">Tiêu đề *</Label>
                    <Input
                      id="title"
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      placeholder="Nhập tiêu đề task"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">Mô tả</Label>
                    <Textarea
                      id="description"
                      value={newTask.description}
                      onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                      placeholder="Nhập mô tả chi tiết"
                      rows={4}
                    />
                  </div>
                  {/* Department selection - only for admins/superadmins */}
                  {(isAdmin || isSuperAdmin) && (
                    <div>
                      <Label htmlFor="taskDepartment">Ban *</Label>
                      <Select
                        value={newTask.department}
                        onValueChange={(value) => setNewTask({ ...newTask, department: value as DepartmentType | 'all', assignedTo: '' })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Chọn ban" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Toàn bộ các ban</SelectItem>
                          <SelectItem value="nhân sự">Nhân sự</SelectItem>
                          <SelectItem value="media">Media</SelectItem>
                          <SelectItem value="content">Content</SelectItem>
                          <SelectItem value="tài chính">Tài chính</SelectItem>
                          <SelectItem value="design">Design</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div>
                    <Label htmlFor="assignedTo">Giao cho</Label>
                    <Select
                      value={newTask.assignedTo}
                      onValueChange={(value) => setNewTask({ ...newTask, assignedTo: value })}
                      disabled={(isAdmin || isSuperAdmin) && !newTask.department}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={(isAdmin || isSuperAdmin) && !newTask.department ? "Chọn ban trước" : "Chọn người thực hiện"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          {newTask.department === 'all' ? 'Toàn bộ thành viên' : 'Toàn bộ ban'}
                        </SelectItem>
                        {departmentMembers?.map((member) => (
                          <SelectItem key={member.id} value={member.id}>
                            {member.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={handleCreateTask}
                    disabled={
                      !newTask.title || 
                      createTaskMutation.isPending ||
                      ((isAdmin || isSuperAdmin) && !newTask.department)
                    }
                    className="w-full"
                  >
                    {createTaskMutation.isPending ? (
                      <FancySpinner className="h-4 w-4" />
                    ) : (
                      'Tạo Task'
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
          </div>

          {/* Admin Statistics and Filters */}
          {(isAdmin || isSuperAdmin) && tasks && tasks.length > 0 && (
            <div className="space-y-4">
              {/* Statistics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold text-primary">{taskStats?.total || 0}</div>
                    <p className="text-xs text-muted-foreground">Tổng tasks</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold text-yellow-600">{taskStats?.byStatus['pending'] || 0}</div>
                    <p className="text-xs text-muted-foreground">Chưa bắt đầu</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold text-blue-600">{taskStats?.byStatus['in_progress'] || 0}</div>
                    <p className="text-xs text-muted-foreground">Đang thực hiện</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold text-green-600">{taskStats?.byStatus['completed'] || 0}</div>
                    <p className="text-xs text-muted-foreground">Hoàn thành</p>
                  </CardContent>
                </Card>
              </div>

              {/* Filters */}
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <Label htmlFor="department-filter">Lọc theo Ban</Label>
                  <Select value={selectedDepartment} onValueChange={(value) => setSelectedDepartment(value as DepartmentType | 'all')}>
                    <SelectTrigger id="department-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả các ban</SelectItem>
                      <SelectItem value="nhân sự">Nhân sự</SelectItem>
                      <SelectItem value="media">Media</SelectItem>
                      <SelectItem value="content">Content</SelectItem>
                      <SelectItem value="tài chính">Tài chính</SelectItem>
                      <SelectItem value="design">Design</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label htmlFor="status-filter">Lọc theo Trạng thái</Label>
                  <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                    <SelectTrigger id="status-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả trạng thái</SelectItem>
                      <SelectItem value="pending">Chưa bắt đầu</SelectItem>
                      <SelectItem value="in_progress">Đang thực hiện</SelectItem>
                      <SelectItem value="completed">Hoàn thành</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center py-12">
            <FancySpinner className="h-8 w-8 text-primary" />
          </div>
        ) : !userDepartment && !isDepartmentLeader && !isAdmin && !isSuperAdmin ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground mb-4">
                Bạn chưa được thêm vào danh sách thành viên của ban nào.
              </p>
              <p className="text-sm text-muted-foreground">
                Vui lòng liên hệ admin để được thêm vào ban phù hợp.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredTasks?.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  Chưa có task nào
                </CardContent>
              </Card>
            ) : (
              filteredTasks?.map((task) => (
                <Card key={task.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle>{task.title}</CardTitle>
                          {(isAdmin || isSuperAdmin) && (
                            <Badge variant="secondary" className="text-xs">
                              {getDepartmentLabel(task.department)}
                            </Badge>
                          )}
                        </div>
                        <CardDescription className="mt-2">
                          {task.description}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(task.status)}
                        {(isAdmin || isSuperAdmin || isDepartmentLeader) && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              if (window.confirm('Bạn có chắc muốn xóa task này?')) {
                                deleteTaskMutation.mutate(task.id);
                              }
                            }}
                            disabled={deleteTaskMutation.isPending}
                          >
                            Xóa
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm text-muted-foreground">
                      {task.assigned_to ? (
                        <div className="flex items-center gap-2">
                          <strong>Giao cho:</strong>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarImage 
                                src={task.assigned_profile?.avatar_url || undefined} 
                                alt={task.assigned_profile?.full_name || task.assigned_profile?.email} 
                              />
                              <AvatarFallback className="bg-primary/10 text-primary text-xs">
                                {(task.assigned_profile?.full_name || task.assigned_profile?.email || '').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span>{task.assigned_profile?.full_name || task.assigned_profile?.email}</span>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <strong>Giao cho:</strong> Toàn ban
                        </div>
                      )}
                      {!isDepartmentLeader && !isAdmin && !isSuperAdmin && (
                        <div className="mt-4">
                          <Label htmlFor={`status-${task.id}`}>Cập nhật trạng thái</Label>
                          <Select
                            value={task.status}
                            onValueChange={(value) =>
                              updateTaskMutation.mutate({ id: task.id, status: value })
                            }
                          >
                            <SelectTrigger id={`status-${task.id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Chưa bắt đầu</SelectItem>
                              <SelectItem value="in_progress">Đang thực hiện</SelectItem>
                              <SelectItem value="completed">Hoàn thành</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
         )}
      </div>
    </div>
  );
};

export default Tasks;

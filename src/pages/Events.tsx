import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { Calendar, MapPin, Users, Plus, Pencil, Trash2, Upload, Ticket, ListOrdered, ScanLine, TestTube2, Settings2, BarChart3, GraduationCap, SendHorizonal, Monitor, Copy, ExternalLink } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { format } from "date-fns";
import { toZonedTime, fromZonedTime } from "date-fns-tz";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import CheckInDialog from "@/components/CheckInDialog";
import TestQRDialog from "@/components/TestQRDialog";
import TemplatePositionEditor, { Position, TemplateStyles } from "@/components/TemplatePositionEditor";
import EventAnalytics from "@/components/EventAnalytics";
import FptStudentManagement from "@/components/FptStudentManagement";
import ManualTicketSender from "@/components/ManualTicketSender";
import KioskTabContent from "@/components/KioskTabContent";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

const DEFAULT_TEMPLATE_STYLES: TemplateStyles = {
  qrBgColor: "#FFFFFF",
  qrColor: "#000000",
  codeBgColor: "#FFFFFF",
  codeColor: "#000000",
};

interface Event {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  max_participants: number | null;
  status: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  ticket_sale_start: string | null;
  ticket_sale_end: string | null;
  is_unlimited_tickets: boolean;
  ticket_type: string;
  ticket_template_url: string | null;
  ticket_price: number;
  fpt_ticket_quota: number | null;
}

const Events = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Force dark mode for admin event management to avoid white-on-white inputs
  useEffect(() => {
    const root = document.documentElement;
    const prevDark = root.classList.contains("dark");
    root.classList.add("dark");
    return () => {
      if (!prevDark) root.classList.remove("dark");
    };
  }, []);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [viewingEventId, setViewingEventId] = useState<string | null>(null);
  const [isManageDialogOpen, setIsManageDialogOpen] = useState(false);
  const [manageEventData, setManageEventData] = useState<Event | null>(null);
  const [checkInEventId, setCheckInEventId] = useState<string | null>(null);
  const [checkInEventTitle, setCheckInEventTitle] = useState<string>("");
  const [isTestQROpen, setIsTestQROpen] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    event_date: "",
    location: "",
    max_participants: "",
    ticket_sale_start: "",
    ticket_sale_end: "",
    is_unlimited_tickets: false,
    ticket_type: "default",
    ticket_price: "",
    qr_marker_color: "#FF0000",
    code_marker_color: "#00FF00",
    template_setup_mode: "color" as "color" | "manual",
    fpt_ticket_quota: "",
    online_payment_enabled: true,
    kiosk_enabled: false,
    kiosk_password: "",
    kiosk_price: "",
  });
  const [ticketTemplate, setTicketTemplate] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
  const [uploadingTemplate, setUploadingTemplate] = useState(false);
  const [qrPosition, setQrPosition] = useState<Position | null>(null);
  const [codePosition, setCodePosition] = useState<Position | null>(null);
  const [templateStyles, setTemplateStyles] = useState<TemplateStyles>(DEFAULT_TEMPLATE_STYLES);
  const [isPositionEditorOpen, setIsPositionEditorOpen] = useState(false);
  const [templatePreviewUrl, setTemplatePreviewUrl] = useState<string | null>(null);

  // Generate preview URL when template file changes
  useEffect(() => {
    if (ticketTemplate) {
      const url = URL.createObjectURL(ticketTemplate);
      setTemplatePreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setTemplatePreviewUrl(null);
    }
  }, [ticketTemplate]);

  // Generate preview URL when thumbnail file changes
  useEffect(() => {
    if (thumbnailFile) {
      const url = URL.createObjectURL(thumbnailFile);
      setThumbnailPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setThumbnailPreviewUrl(null);
    }
  }, [thumbnailFile]);

  const { data: events, isLoading } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .order("event_date", { ascending: true });

      if (error) throw error;
      return data as Event[];
    },
  });

  const { data: eventRegistrations } = useQuery({
    queryKey: ["event-registrations", viewingEventId],
    queryFn: async () => {
      if (!viewingEventId) return [];
      
      const { data: registrations, error } = await supabase
        .from("event_registrations")
        .select(`
          *,
          tickets (
            ticket_code,
            qr_data,
            is_checked_in,
            is_fpt_student,
            tier_id
          )
        `)
        .eq("event_id", viewingEventId)
        .eq("payment_status", "completed")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch tier info for this event
      const { data: tiers } = await supabase
        .from("event_ticket_tiers")
        .select("id, name, background_color")
        .eq("event_id", viewingEventId);
      const tierMap: Record<string, { name: string; background_color: string | null }> = {};
      (tiers || []).forEach((t: any) => { tierMap[t.id] = { name: t.name, background_color: t.background_color }; });

      // For FPT student registrations, fetch MSSV
      const fptRegs = (registrations || []).filter((r: any) => ['fpt_student', 'fpt_student_paid'].includes(r.payment_method));
      let fptMssvMap: Record<string, string> = {};
      if (fptRegs.length > 0) {
        const { data: fptData } = await supabase
          .from("fpt_student_registrations" as any)
          .select("email, mssv")
          .eq("event_id", viewingEventId)
          .eq("status", "approved");
        if (fptData) {
          (fptData as any[]).forEach((f: any) => {
            fptMssvMap[f.email] = f.mssv;
          });
        }
      }

      return (registrations || []).map((r: any) => ({
        ...r,
        tickets: (r.tickets || []).map((t: any) => ({
          ...t,
          tier_name: t.tier_id ? tierMap[t.tier_id]?.name || null : null,
          tier_background_color: t.tier_id ? tierMap[t.tier_id]?.background_color || null : null,
        })),
        fpt_mssv: ['fpt_student', 'fpt_student_paid'].includes(r.payment_method) ? (fptMssvMap[r.user_email] || null) : null,
      }));
    },
    enabled: !!viewingEventId,
  });

  const createEventMutation = useMutation({
    mutationFn: async (newEvent: typeof formData) => {
      let ticket_template_url = null;
      let thumbnail_url = null;

      // Upload thumbnail if provided
      if (thumbnailFile) {
        const fileExt = thumbnailFile.name.split('.').pop();
        const fileName = `event-thumbnails/${crypto.randomUUID()}.${fileExt}`;

        const { error: thumbError } = await supabase.storage
          .from('pandoru-images')
          .upload(fileName, thumbnailFile, {
            contentType: thumbnailFile.type,
            upsert: true,
          });

        if (thumbError) {
          console.error('Thumbnail upload error:', thumbError);
          throw thumbError;
        }

        const { data: publicUrlData } = supabase.storage
          .from('pandoru-images')
          .getPublicUrl(fileName);
        thumbnail_url = publicUrlData.publicUrl;
      }

      // Upload ticket template if custom type and file selected
      if (newEvent.ticket_type === "custom" && ticketTemplate) {
        const fileExt = ticketTemplate.name.split('.').pop();
        const fileName = `${crypto.randomUUID()}.${fileExt}`;
        const filePath = `${user?.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('ticket-templates')
          .upload(filePath, ticketTemplate);

        if (uploadError) throw uploadError;
        ticket_template_url = filePath;
      }

      // Convert Vietnam timezone to UTC for storage
      const eventDateUTC = newEvent.event_date 
        ? fromZonedTime(newEvent.event_date, VN_TIMEZONE).toISOString()
        : null;
      const saleStartUTC = newEvent.ticket_sale_start
        ? fromZonedTime(newEvent.ticket_sale_start, VN_TIMEZONE).toISOString()
        : null;
      const saleEndUTC = newEvent.ticket_sale_end
        ? fromZonedTime(newEvent.ticket_sale_end, VN_TIMEZONE).toISOString()
        : null;

      const { data, error } = await supabase
        .from("events")
        .insert([{
          title: newEvent.title,
          description: newEvent.description,
          event_date: eventDateUTC,
          location: newEvent.location,
          max_participants: newEvent.is_unlimited_tickets ? null : (newEvent.max_participants ? parseInt(newEvent.max_participants) : null),
          status: "upcoming",
          ticket_sale_start: saleStartUTC,
          ticket_sale_end: saleEndUTC,
          is_unlimited_tickets: newEvent.is_unlimited_tickets,
          ticket_type: newEvent.ticket_type,
          ticket_template_url,
          ticket_price: newEvent.ticket_price ? parseFloat(newEvent.ticket_price) : 0,
          ticket_qr_marker_color: newEvent.qr_marker_color,
          ticket_code_marker_color: newEvent.code_marker_color,
          template_setup_mode: newEvent.template_setup_mode,
          qr_position: qrPosition ? JSON.parse(JSON.stringify(qrPosition)) : null,
          code_position: codePosition ? JSON.parse(JSON.stringify(codePosition)) : null,
          template_styles: templateStyles ? JSON.parse(JSON.stringify(templateStyles)) : null,
          thumbnail_url,
          fpt_ticket_quota: newEvent.fpt_ticket_quota ? parseInt(newEvent.fpt_ticket_quota) : null,
          online_payment_enabled: newEvent.online_payment_enabled,
          kiosk_enabled: newEvent.kiosk_enabled,
          kiosk_password_hash: newEvent.kiosk_enabled && newEvent.kiosk_password ? newEvent.kiosk_password : null,
          kiosk_price: newEvent.kiosk_enabled && newEvent.kiosk_price ? parseFloat(newEvent.kiosk_price) : null,
          created_by: user?.id,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast({
        title: "Thành công",
        description: "Đã tạo sự kiện mới",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: "Lỗi",
        description: "Không thể tạo sự kiện",
        variant: "destructive",
      });
    },
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: typeof formData }) => {
      let ticket_template_url = editingEvent?.ticket_template_url;
      let thumbnail_url = (editingEvent as any)?.thumbnail_url || null;

      // Upload new thumbnail if provided
      if (thumbnailFile) {
        const fileExt = thumbnailFile.name.split('.').pop();
        const fileName = `event-thumbnails/${crypto.randomUUID()}.${fileExt}`;

        const { error: thumbError } = await supabase.storage
          .from('pandoru-images')
          .upload(fileName, thumbnailFile);

        if (thumbError) throw thumbError;

        const { data: publicUrlData } = supabase.storage
          .from('pandoru-images')
          .getPublicUrl(fileName);
        thumbnail_url = publicUrlData.publicUrl;
      }

      // Upload new ticket template if custom type and new file selected
      if (updates.ticket_type === "custom" && ticketTemplate) {
        const fileExt = ticketTemplate.name.split('.').pop();
        const fileName = `${crypto.randomUUID()}.${fileExt}`;
        const filePath = `${user?.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('ticket-templates')
          .upload(filePath, ticketTemplate);

        if (uploadError) throw uploadError;

        // Delete old template if exists
        if (ticket_template_url) {
          await supabase.storage.from('ticket-templates').remove([ticket_template_url]);
        }

        ticket_template_url = filePath;
      }

      // Convert Vietnam timezone to UTC for storage
      const eventDateUTC = updates.event_date 
        ? fromZonedTime(updates.event_date, VN_TIMEZONE).toISOString()
        : null;
      const saleStartUTC = updates.ticket_sale_start
        ? fromZonedTime(updates.ticket_sale_start, VN_TIMEZONE).toISOString()
        : null;
      const saleEndUTC = updates.ticket_sale_end
        ? fromZonedTime(updates.ticket_sale_end, VN_TIMEZONE).toISOString()
        : null;

      const { data, error } = await supabase
        .from("events")
        .update({
          title: updates.title,
          description: updates.description,
          event_date: eventDateUTC,
          location: updates.location,
          max_participants: updates.is_unlimited_tickets ? null : (updates.max_participants ? parseInt(updates.max_participants) : null),
          status: "upcoming",
          ticket_sale_start: saleStartUTC,
          ticket_sale_end: saleEndUTC,
          is_unlimited_tickets: updates.is_unlimited_tickets,
          ticket_type: updates.ticket_type,
          ticket_template_url,
          ticket_price: updates.ticket_price ? parseFloat(updates.ticket_price) : 0,
          ticket_qr_marker_color: updates.qr_marker_color,
          ticket_code_marker_color: updates.code_marker_color,
          template_setup_mode: updates.template_setup_mode,
          qr_position: qrPosition ? JSON.parse(JSON.stringify(qrPosition)) : null,
          code_position: codePosition ? JSON.parse(JSON.stringify(codePosition)) : null,
          template_styles: templateStyles ? JSON.parse(JSON.stringify(templateStyles)) : null,
          thumbnail_url,
          fpt_ticket_quota: updates.fpt_ticket_quota ? parseInt(updates.fpt_ticket_quota) : null,
          online_payment_enabled: updates.online_payment_enabled,
          kiosk_enabled: updates.kiosk_enabled,
          kiosk_password_hash: updates.kiosk_enabled && updates.kiosk_password ? updates.kiosk_password : ((editingEvent as any)?.kiosk_password_hash ?? null),
          kiosk_price: updates.kiosk_enabled && updates.kiosk_price ? parseFloat(updates.kiosk_price) : null,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast({
        title: "Thành công",
        description: "Đã cập nhật sự kiện",
      });
      setIsDialogOpen(false);
      setEditingEvent(null);
      resetForm();
    },
    onError: () => {
      toast({
        title: "Lỗi",
        description: "Không thể cập nhật sự kiện",
        variant: "destructive",
      });
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      // 1. Collect all storage URLs to clean up
      const [eventRes, tiersRes, ticketsRes] = await Promise.all([
        supabase.from("events").select("ticket_template_url, thumbnail_url").eq("id", id).maybeSingle(),
        supabase.from("event_ticket_tiers").select("ticket_template_url").eq("event_id", id),
        supabase.from("tickets").select("ticket_image_url, checkin_photo_url").eq("event_id", id),
      ]);

      // Helper: extract { bucket, path } from a public storage URL
      const parseStorageUrl = (url: string | null | undefined): { bucket: string; path: string } | null => {
        if (!url) return null;
        const match = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
        if (!match) return null;
        return { bucket: match[1], path: decodeURIComponent(match[2]) };
      };

      const filesByBucket: Record<string, string[]> = {};
      const addFile = (url: string | null | undefined) => {
        const parsed = parseStorageUrl(url);
        if (!parsed) return;
        if (!filesByBucket[parsed.bucket]) filesByBucket[parsed.bucket] = [];
        filesByBucket[parsed.bucket].push(parsed.path);
      };

      addFile(eventRes.data?.ticket_template_url);
      addFile(eventRes.data?.thumbnail_url);
      (tiersRes.data || []).forEach((t: any) => addFile(t.ticket_template_url));
      (ticketsRes.data || []).forEach((t: any) => {
        addFile(t.ticket_image_url);
        addFile(t.checkin_photo_url);
      });

      // 2. Delete event (cascades to tiers/registrations/tickets via FK)
      const { error } = await supabase
        .from("events")
        .delete()
        .eq("id", id);

      if (error) throw error;

      // 3. Best-effort delete storage files (don't fail if some are missing)
      await Promise.all(
        Object.entries(filesByBucket).map(([bucket, paths]) =>
          paths.length ? supabase.storage.from(bucket).remove(paths) : Promise.resolve()
        )
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast({
        title: "Thành công",
        description: "Đã xóa sự kiện",
      });
    },
    onError: () => {
      toast({
        title: "Lỗi",
        description: "Không thể xóa sự kiện",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      event_date: "",
      location: "",
      max_participants: "",
      ticket_sale_start: "",
      ticket_sale_end: "",
      is_unlimited_tickets: false,
      ticket_type: "default",
      ticket_price: "",
      qr_marker_color: "#FF0000",
      code_marker_color: "#00FF00",
      template_setup_mode: "color",
      fpt_ticket_quota: "",
      online_payment_enabled: true,
      kiosk_enabled: false,
      kiosk_password: "",
      kiosk_price: "",
    });
    setTicketTemplate(null);
    setThumbnailFile(null);
    setThumbnailPreviewUrl(null);
    setEditingEvent(null);
    setQrPosition(null);
    setCodePosition(null);
    setTemplateStyles(DEFAULT_TEMPLATE_STYLES);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast({
        title: "Lỗi",
        description: "Vui lòng nhập tên sự kiện",
        variant: "destructive",
      });
      return;
    }

    if (!formData.event_date) {
      toast({
        title: "Lỗi",
        description: "Vui lòng chọn ngày tổ chức sự kiện",
        variant: "destructive",
      });
      return;
    }
    
    // Validate template setup for custom type with manual mode
    if (formData.ticket_type === "custom" && formData.template_setup_mode === "manual") {
      if (!ticketTemplate && !editingEvent?.ticket_template_url) {
        toast({
          title: "Lỗi",
          description: "Vui lòng tải lên template vé",
          variant: "destructive",
        });
        return;
      }
      if (!qrPosition || !codePosition) {
        toast({
          title: "Lỗi", 
          description: "Vui lòng thiết lập vị trí QR code và mã vé trên template",
          variant: "destructive",
        });
        return;
      }
    }
    
    if (editingEvent) {
      updateEventMutation.mutate({ id: editingEvent.id, updates: formData });
    } else {
      createEventMutation.mutate(formData);
    }
  };

  const handleEdit = (event: Event) => {
    setEditingEvent(event);
    
    // Convert UTC to Vietnam timezone for display in form
    const eventDateVN = event.event_date 
      ? format(toZonedTime(new Date(event.event_date), VN_TIMEZONE), "yyyy-MM-dd'T'HH:mm")
      : "";
    const saleStartVN = event.ticket_sale_start
      ? format(toZonedTime(new Date(event.ticket_sale_start), VN_TIMEZONE), "yyyy-MM-dd'T'HH:mm")
      : "";
    const saleEndVN = event.ticket_sale_end
      ? format(toZonedTime(new Date(event.ticket_sale_end), VN_TIMEZONE), "yyyy-MM-dd'T'HH:mm")
      : "";
    
    setFormData({
      title: event.title,
      description: event.description || "",
      event_date: eventDateVN,
      location: event.location || "",
      max_participants: event.max_participants?.toString() || "",
      ticket_sale_start: saleStartVN,
      ticket_sale_end: saleEndVN,
      is_unlimited_tickets: event.is_unlimited_tickets,
      ticket_type: event.ticket_type,
      ticket_price: event.ticket_price?.toString() || "",
      qr_marker_color: (event as any).ticket_qr_marker_color || "#FF0000",
      code_marker_color: (event as any).ticket_code_marker_color || "#00FF00",
      template_setup_mode: ((event as any).template_setup_mode as "color" | "manual") || "color",
      fpt_ticket_quota: (event as any).fpt_ticket_quota?.toString() || "",
      online_payment_enabled: (event as any).online_payment_enabled !== false,
      kiosk_enabled: (event as any).kiosk_enabled || false,
      kiosk_password: "",
      kiosk_price: (event as any).kiosk_price?.toString() || "",
    });
    setQrPosition((event as any).qr_position || null);
    setCodePosition((event as any).code_position || null);
    setTemplateStyles((event as any).template_styles || DEFAULT_TEMPLATE_STYLES);
    setTicketTemplate(null);
    setThumbnailFile(null);
    setThumbnailPreviewUrl((event as any).thumbnail_url || null);
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    if (confirm("Bạn có chắc chắn muốn xóa sự kiện này?")) {
      deleteEventMutation.mutate(id);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "upcoming":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200";
      case "ongoing":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "completed":
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "upcoming":
        return "Sắp diễn ra";
      case "ongoing":
        return "Đang diễn ra";
      case "completed":
        return "Đã kết thúc";
      default:
        return status;
    }
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      <div className="container mx-auto p-6 max-w-6xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Quản lý sự kiện</h1>
            <p className="text-muted-foreground">Tạo và quản lý các sự kiện của câu lạc bộ</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsTestQROpen(true)}>
              <TestTube2 className="mr-2 h-4 w-4" />
              Test QR
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) {
                resetForm();
              }
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Thêm sự kiện
                </Button>
              </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingEvent ? "Chỉnh sửa sự kiện" : "Thêm sự kiện mới"}</DialogTitle>
                <DialogDescription>
                  {editingEvent ? "Cập nhật thông tin sự kiện" : "Tạo sự kiện mới cho câu lạc bộ"}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="title">Tên sự kiện *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="description">Mô tả</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={4}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="thumbnail">Ảnh thumbnail sự kiện</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="thumbnail"
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setThumbnailFile(file);
                      }}
                      className="cursor-pointer"
                    />
                    <Upload className="h-4 w-4 text-muted-foreground" />
                  </div>
                  {(thumbnailPreviewUrl) && (
                    <img
                      src={thumbnailPreviewUrl}
                      alt="Thumbnail preview"
                      className="w-full max-h-48 object-cover rounded-lg border"
                    />
                  )}
                </div>
                
                <div className="space-y-4 border-t pt-4">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Ticket className="h-4 w-4" />
                    Thông tin bán vé
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="ticket_sale_start">Ngày bắt đầu bán vé</Label>
                      <Input
                        id="ticket_sale_start"
                        type="datetime-local"
                        value={formData.ticket_sale_start}
                        onChange={(e) => setFormData({ ...formData, ticket_sale_start: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="ticket_sale_end">Ngày kết thúc bán vé</Label>
                      <Input
                        id="ticket_sale_end"
                        type="datetime-local"
                        value={formData.ticket_sale_end}
                        onChange={(e) => setFormData({ ...formData, ticket_sale_end: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ticket_price">Giá vé (VNĐ) *</Label>
                    <Input
                      id="ticket_price"
                      type="number"
                      min={0}
                      value={formData.ticket_price}
                      onChange={(e) => setFormData({ ...formData, ticket_price: e.target.value })}
                      placeholder="Nhập giá vé"
                      required
                    />
                  </div>

                  {/* Payment Mode Toggles */}
                  <div className="space-y-3 rounded-lg border border-white/10 p-3 bg-white/5">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      <Settings2 className="h-4 w-4" /> Phương thức thanh toán
                    </Label>
                    <p className="text-xs text-muted-foreground">Bật/tắt các kênh thanh toán cho sự kiện này.</p>
                    <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-blue-500/15 flex items-center justify-center">
                          <ExternalLink className="h-4 w-4 text-blue-400" />
                        </div>
                        <div>
                          <Label className="text-sm font-medium cursor-pointer">Thanh toán online</Label>
                          <p className="text-xs text-muted-foreground">QR SePay, thẻ ngân hàng</p>
                        </div>
                      </div>
                      <Switch
                        checked={formData.online_payment_enabled}
                        onCheckedChange={(checked) => setFormData({ ...formData, online_payment_enabled: checked })}
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-white/10 p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-pink-500/15 flex items-center justify-center">
                          <Monitor className="h-4 w-4 text-pink-400" />
                        </div>
                        <div>
                          <Label className="text-sm font-medium cursor-pointer">Thanh toán Kiosk</Label>
                          <p className="text-xs text-muted-foreground">Bán vé tại quầy, QR/cash</p>
                        </div>
                      </div>
                      <Switch
                        checked={formData.kiosk_enabled}
                        onCheckedChange={(checked) => setFormData({ ...formData, kiosk_enabled: checked })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="is_unlimited_tickets"
                        checked={formData.is_unlimited_tickets}
                        onCheckedChange={(checked) => 
                          setFormData({ ...formData, is_unlimited_tickets: checked as boolean })
                        }
                      />
                      <Label htmlFor="is_unlimited_tickets" className="cursor-pointer">
                        Không giới hạn số lượng vé
                      </Label>
                    </div>
                    {!formData.is_unlimited_tickets && (
                      <div>
                        <Label htmlFor="max_participants">Số lượng vé</Label>
                        <Input
                          id="max_participants"
                          type="number"
                          value={formData.max_participants}
                          onChange={(e) => setFormData({ ...formData, max_participants: e.target.value })}
                          placeholder="Nhập số lượng vé"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ticket_type">Kiểu vé</Label>
                    <Select
                      value={formData.ticket_type}
                      onValueChange={(value) => setFormData({ ...formData, ticket_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">Mặc định</SelectItem>
                        <SelectItem value="custom">Tùy chỉnh</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {formData.ticket_type === "custom" && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="ticket_template">Template vé</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id="ticket_template"
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setTicketTemplate(file);
                                // Reset positions when new template is uploaded
                                if (formData.template_setup_mode === "manual") {
                                  setQrPosition(null);
                                  setCodePosition(null);
                                }
                              }
                            }}
                            className="cursor-pointer"
                          />
                          <Upload className="h-4 w-4 text-muted-foreground" />
                        </div>
                        {ticketTemplate && (
                          <p className="text-sm text-muted-foreground">
                            Đã chọn: {ticketTemplate.name}
                          </p>
                        )}
                        {editingEvent?.ticket_template_url && !ticketTemplate && (
                          <p className="text-sm text-muted-foreground">
                            Template hiện tại đã được tải lên
                          </p>
                        )}
                      </div>

                      <div className="space-y-3">
                        <Label>Phương thức thiết lập vị trí</Label>
                        <RadioGroup
                          value={formData.template_setup_mode}
                          onValueChange={(value: "color" | "manual") => {
                            setFormData({ ...formData, template_setup_mode: value });
                            if (value === "color") {
                              setQrPosition(null);
                              setCodePosition(null);
                            }
                          }}
                          className="flex flex-col gap-2"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="color" id="mode-color" />
                            <Label htmlFor="mode-color" className="font-normal cursor-pointer">
                              Dùng ô màu đánh dấu (tự động nhận diện)
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="manual" id="mode-manual" />
                            <Label htmlFor="mode-manual" className="font-normal cursor-pointer">
                              Thiết lập thủ công (kéo thả vị trí)
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>

                      {formData.template_setup_mode === "color" && (
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="qr_marker_color">Màu đánh dấu QR Code</Label>
                            <div className="flex gap-2">
                              <Input
                                id="qr_marker_color"
                                type="color"
                                value={formData.qr_marker_color}
                                onChange={(e) => setFormData({ ...formData, qr_marker_color: e.target.value })}
                                className="w-20 h-10"
                              />
                              <Input
                                type="text"
                                value={formData.qr_marker_color}
                                onChange={(e) => setFormData({ ...formData, qr_marker_color: e.target.value })}
                                placeholder="#FF0000"
                                className="flex-1"
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Màu của ô đánh dấu vị trí QR code trên template
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="code_marker_color">Màu đánh dấu mã vé</Label>
                            <div className="flex gap-2">
                              <Input
                                id="code_marker_color"
                                type="color"
                                value={formData.code_marker_color}
                                onChange={(e) => setFormData({ ...formData, code_marker_color: e.target.value })}
                                className="w-20 h-10"
                              />
                              <Input
                                type="text"
                                value={formData.code_marker_color}
                                onChange={(e) => setFormData({ ...formData, code_marker_color: e.target.value })}
                                placeholder="#00FF00"
                                className="flex-1"
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Màu của ô đánh dấu vị trí mã vé trên template
                            </p>
                          </div>
                        </div>
                      )}

                      {formData.template_setup_mode === "manual" && (
                        <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">Vị trí QR Code và Mã vé</p>
                              <p className="text-sm text-muted-foreground">
                                {qrPosition && codePosition 
                                  ? "Đã thiết lập vị trí" 
                                  : "Chưa thiết lập - Bấm nút để cấu hình"}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant={qrPosition && codePosition ? "outline" : "default"}
                              onClick={() => {
                                if (!ticketTemplate && !editingEvent?.ticket_template_url) {
                                  toast({
                                    title: "Lỗi",
                                    description: "Vui lòng tải lên template vé trước",
                                    variant: "destructive",
                                  });
                                  return;
                                }
                                setIsPositionEditorOpen(true);
                              }}
                            >
                              <Settings2 className="mr-2 h-4 w-4" />
                              {qrPosition && codePosition ? "Chỉnh sửa" : "Thiết lập"}
                            </Button>
                          </div>
                          {qrPosition && codePosition && (
                            <div className="text-xs text-muted-foreground grid grid-cols-2 gap-2">
                              <div>QR: {Math.round(qrPosition.x)}, {Math.round(qrPosition.y)} ({Math.round(qrPosition.width)}x{Math.round(qrPosition.height)})</div>
                              <div>Mã vé: {Math.round(codePosition.x)}, {Math.round(codePosition.y)} ({Math.round(codePosition.width)}x{Math.round(codePosition.height)})</div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4 border-t pt-4">
                  <div>
                    <Label htmlFor="event_date">Ngày tổ chức sự kiện *</Label>
                    <Input
                      id="event_date"
                      type="datetime-local"
                      value={formData.event_date}
                      onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="location">Địa điểm</Label>
                    <Input
                      id="location"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="Nhập địa điểm tổ chức"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Hủy
                  </Button>
                  <Button type="submit" disabled={uploadingTemplate}>
                    {uploadingTemplate ? "Đang tải..." : editingEvent ? "Cập nhật" : "Tạo sự kiện"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        <TestQRDialog 
          open={isTestQROpen} 
          onOpenChange={setIsTestQROpen}
        />

        {isLoading ? (
          <div className="text-center py-8">Đang tải...</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events?.map((event) => (
              <Card key={event.id}>
                <CardHeader>
                    <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <CardTitle className="mb-2">{event.title}</CardTitle>
                      <div className="flex flex-wrap gap-1.5 mb-1">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(event.status)}`}>
                          {getStatusLabel(event.status)}
                        </span>
                        {(event as any).online_payment_enabled !== false && (
                          <span className="inline-block px-2 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
                            Online
                          </span>
                        )}
                        {(event as any).kiosk_enabled && (
                          <span className="inline-block px-2 py-1 rounded-full text-xs font-medium bg-pink-500/20 text-pink-400 border border-pink-500/30">
                            Kiosk
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          setViewingEventId(event.id);
                          setManageEventData(event);
                          setIsManageDialogOpen(true);
                        }}
                        title="Quản lý đơn đăng ký"
                      >
                        <ListOrdered className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => {
                          setCheckInEventId(event.id);
                          setCheckInEventTitle(event.title);
                        }}
                        title="Check-in"
                      >
                        <ScanLine className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(event)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(event.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription className="mb-4">
                    {event.description || "Không có mô tả"}
                  </CardDescription>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{format(toZonedTime(new Date(event.event_date), VN_TIMEZONE), "dd/MM/yyyy HH:mm")}</span>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        <span>{event.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Ticket className="h-4 w-4" />
                      <span>
                        {event.is_unlimited_tickets 
                          ? "Không giới hạn" 
                          : event.max_participants 
                            ? `${event.max_participants} vé` 
                            : "Chưa thiết lập"}
                      </span>
                    </div>
                    {event.ticket_sale_start && (
                      <div className="text-xs text-muted-foreground pt-2 border-t">
                        Bán vé: {format(toZonedTime(new Date(event.ticket_sale_start), VN_TIMEZONE), "dd/MM/yyyy")}
                        {event.ticket_sale_end && ` - ${format(toZonedTime(new Date(event.ticket_sale_end), VN_TIMEZONE), "dd/MM/yyyy")}`}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!isLoading && events?.length === 0 && (
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">Chưa có sự kiện nào. Hãy tạo sự kiện đầu tiên!</p>
            </CardContent>
          </Card>
        )}

        {/* Event Management Dialog */}
        <Dialog open={isManageDialogOpen} onOpenChange={setIsManageDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{manageEventData?.title || "Quản lý sự kiện"}</DialogTitle>
              <DialogDescription>
                Xem danh sách đăng ký và phân tích sự kiện
              </DialogDescription>
            </DialogHeader>
            
            <Tabs defaultValue="analytics" className="w-full">
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="analytics">
                  <BarChart3 className="h-4 w-4 mr-1.5" /> Phân tích
                </TabsTrigger>
                <TabsTrigger value="registrations">
                  <ListOrdered className="h-4 w-4 mr-1.5" /> Đơn đăng ký
                </TabsTrigger>
                <TabsTrigger value="fpt-students">
                  <GraduationCap className="h-4 w-4 mr-1.5" /> SV FPT
                </TabsTrigger>
                <TabsTrigger value="manual-send">
                  <SendHorizonal className="h-4 w-4 mr-1.5" /> Gửi vé
                </TabsTrigger>
                <TabsTrigger value="kiosk">
                  <Monitor className="h-4 w-4 mr-1.5" /> Kiosk
                </TabsTrigger>
              </TabsList>

              <TabsContent value="analytics" className="mt-4">
                {viewingEventId && manageEventData && (
                  <EventAnalytics
                    eventId={viewingEventId}
                    eventTitle={manageEventData.title}
                    ticketPrice={manageEventData.ticket_price}
                  />
                )}
              </TabsContent>

              <TabsContent value="registrations" className="mt-4">
                {eventRegistrations && eventRegistrations.length > 0 ? (
                  <div className="space-y-4">
                    {/* Desktop table */}
                    <div className="rounded-md border hidden md:block">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Người mua</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Số lượng</TableHead>
                            <TableHead>Tổng tiền</TableHead>
                            <TableHead>Trạng thái</TableHead>
                            <TableHead>Mã vé</TableHead>
                            <TableHead>Check-in</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {eventRegistrations.map((registration: any) => (
                            <TableRow key={registration.id}>
                              <TableCell className="font-medium">
                                <div className="flex items-center gap-2">
                                  {registration.user_name}
                                  {registration.payment_method === 'fpt_student' && (
                                    <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-[10px] px-1.5 py-0">FPT free</Badge>
                                  )}
                                  {registration.payment_method === 'fpt_student_paid' && (
                                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30 text-[10px] px-1.5 py-0">FPT trả phí</Badge>
                                  )}
                                  {registration.payment_method === 'manual' && (
                                    <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-[10px] px-1.5 py-0">Thủ công</Badge>
                                  )}
                                </div>
                                {registration.fpt_mssv && (
                                  <span className="text-xs text-muted-foreground font-mono">{registration.fpt_mssv}</span>
                                )}
                              </TableCell>
                              <TableCell>{registration.user_email}</TableCell>
                              <TableCell>{registration.quantity}</TableCell>
                              <TableCell>
                                {registration.payment_method === 'manual' ? (
                                  <span className="text-muted-foreground text-sm">Miễn phí</span>
                                ) : (
                                  <>{(registration.total_amount ?? 0).toLocaleString("vi-VN")} VNĐ</>
                                )}
                              </TableCell>
                              <TableCell>
                                <Badge variant={registration.payment_status === 'completed' ? 'default' : 'secondary'}>
                                  {registration.payment_method === 'manual' ? 'Gửi thủ công' : registration.payment_status === 'completed' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {registration.tickets?.length > 0 ? (
                                  <div className="space-y-1">
                                    {registration.tickets.map((ticket: any, idx: number) => {
                                      const tierName = ticket.tier_name;
                                      const tierColor = ticket.tier_background_color;
                                      return (
                                        <div key={idx} className="flex items-center gap-1.5 flex-wrap">
                                          <span className="text-sm font-mono">{ticket.ticket_code}</span>
                                          {tierName && (
                                            <Badge
                                              className="text-[10px] border font-semibold px-1.5 py-0"
                                              style={tierColor ? {
                                                backgroundColor: `${tierColor}33`,
                                                borderColor: `${tierColor}80`,
                                                color: tierColor,
                                              } : undefined}
                                            >
                                              🎫 {tierName}
                                            </Badge>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : <span className="text-muted-foreground text-sm">Chưa tạo</span>}
                              </TableCell>
                              <TableCell>
                                {registration.tickets?.length > 0 ? (
                                  <div className="space-y-1">
                                    {registration.tickets.map((ticket: any, idx: number) => (
                                      <Badge key={idx} variant={ticket.is_checked_in ? 'default' : 'secondary'}>
                                        {ticket.is_checked_in ? 'Đã check-in' : 'Chưa check-in'}
                                      </Badge>
                                    ))}
                                  </div>
                                ) : <span className="text-muted-foreground text-sm">-</span>}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    {/* Mobile cards */}
                    <div className="md:hidden space-y-3">
                      {eventRegistrations.map((registration: any) => (
                        <div key={registration.id} className="rounded-lg border border-white/20 bg-white/5 p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-medium truncate">{registration.user_name}</p>
                                {registration.payment_method === 'fpt_student' && (
                                  <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-[10px] px-1.5 py-0">FPT free</Badge>
                                )}
                                {registration.payment_method === 'fpt_student_paid' && (
                                  <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30 text-[10px] px-1.5 py-0">FPT trả phí</Badge>
                                )}
                                {registration.payment_method === 'manual' && (
                                  <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30 text-[10px] px-1.5 py-0">Thủ công</Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground truncate">{registration.user_email}</p>
                              {registration.fpt_mssv && (
                                <p className="text-xs text-muted-foreground font-mono">{registration.fpt_mssv}</p>
                              )}
                            </div>
                            <Badge variant={registration.payment_status === 'completed' ? 'default' : 'secondary'} className="shrink-0">
                              {registration.payment_method === 'manual' ? 'Thủ công' : registration.payment_status === 'completed' ? 'Đã thanh toán' : 'Chờ'}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm">
                            <span>SL: <strong>{registration.quantity}</strong></span>
                            <span>Tổng: <strong>{registration.payment_method === 'manual' ? 'Miễn phí' : `${(registration.total_amount ?? 0).toLocaleString("vi-VN")} VNĐ`}</strong></span>
                          </div>
                          {registration.tickets?.length > 0 && (
                            <div className="border-t border-white/10 pt-2 space-y-1">
                              {registration.tickets.map((ticket: any, idx: number) => {
                                const tierName = ticket.tier_name;
                                const tierColor = ticket.tier_background_color;
                                return (
                                  <div key={idx} className="flex items-center justify-between gap-2 text-sm">
                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                      <span className="font-mono text-xs">{ticket.ticket_code}</span>
                                      {tierName && (
                                        <Badge
                                          className="text-[9px] border font-semibold px-1 py-0"
                                          style={tierColor ? {
                                            backgroundColor: `${tierColor}33`,
                                            borderColor: `${tierColor}80`,
                                            color: tierColor,
                                          } : undefined}
                                        >
                                          🎫 {tierName}
                                        </Badge>
                                      )}
                                    </div>
                                    <Badge variant={ticket.is_checked_in ? 'default' : 'secondary'} className="text-xs shrink-0">
                                      {ticket.is_checked_in ? 'Đã check-in' : 'Chưa'}
                                    </Badge>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">Chưa có đơn đăng ký nào</div>
                )}
              </TabsContent>

              <TabsContent value="fpt-students" className="mt-4">
                {viewingEventId && (
                  <FptStudentManagement
                    eventId={viewingEventId}
                    eventTitle={manageEventData?.title || ""}
                    fptTicketQuota={manageEventData?.fpt_ticket_quota ?? null}
                    onQuotaUpdated={() => queryClient.invalidateQueries({ queryKey: ["events"] })}
                  />
                )}
              </TabsContent>

              <TabsContent value="manual-send" className="mt-4">
                {viewingEventId && manageEventData && (
                  <ManualTicketSender
                    eventId={viewingEventId}
                    eventTitle={manageEventData.title}
                  />
                )}
              </TabsContent>

              <TabsContent value="kiosk" className="mt-4">
                {viewingEventId && manageEventData && (
                  <KioskTabContent
                    event={manageEventData}
                    onSaved={(updated) => {
                      setManageEventData({ ...manageEventData, ...updated } as any);
                      queryClient.invalidateQueries({ queryKey: ["events"] });
                    }}
                  />
                )}
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>

        {/* Check-in Dialog */}
        {checkInEventId && (
          <CheckInDialog
            eventId={checkInEventId}
            eventTitle={checkInEventTitle}
            open={!!checkInEventId}
            onOpenChange={(open) => {
              if (!open) {
                setCheckInEventId(null);
                setCheckInEventTitle("");
              }
            }}
          />
        )}

        {/* Template Position Editor */}
        <TemplatePositionEditor
          open={isPositionEditorOpen}
          onOpenChange={setIsPositionEditorOpen}
          templateFile={ticketTemplate}
          templateUrl={editingEvent?.ticket_template_url 
            ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/authenticated/ticket-templates/${editingEvent.ticket_template_url}`
            : null}
          initialQrPosition={qrPosition}
          initialCodePosition={codePosition}
          initialStyles={templateStyles}
          onSave={(qr, code, styles) => {
            setQrPosition(qr);
            setCodePosition(code);
            setTemplateStyles(styles);
          }}
        />
      </div>
    </div>
  );
};

export default Events;
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

export default function AdminMenuTrigger() {
  const { toggleSidebar, openMobile, open, isMobile } = useSidebar();
  return (
    <Button variant="outline" onClick={toggleSidebar} aria-label="Mở menu quản trị" aria-expanded={isMobile ? openMobile : open} className="h-11 shrink-0 gap-2 bg-card">
      <Menu className="h-4 w-4" />
      <span>Chức năng</span>
    </Button>
  );
}
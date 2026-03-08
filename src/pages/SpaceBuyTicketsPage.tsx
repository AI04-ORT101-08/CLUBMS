import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Sun, Moon } from "lucide-react";
import SpaceBuyTickets from "@/components/SpaceBuyTickets";

const SpaceBuyTicketsPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [spaceTheme, setSpaceTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("space-theme") as "light" | "dark") || "dark";
    }
    return "dark";
  });

  const isDark = spaceTheme === "dark";
  const toggleTheme = () => {
    const next = isDark ? "light" : "dark";
    setSpaceTheme(next);
    localStorage.setItem("space-theme", next);
  };

  useEffect(() => {
    if (!user) navigate("/space/auth");
  }, [user, navigate]);

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? "bg-[#18191a] text-gray-100" : "bg-[#f0f2f5] text-gray-900"}`}>
      {/* Header */}
      <div className={`sticky top-0 z-40 ${isDark ? "bg-[#242526] border-gray-700" : "bg-white border-gray-200"} border-b shadow-sm`}>
        <div className="max-w-2xl mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/space")}
              className={`h-9 w-9 rounded-full ${isDark ? "text-gray-300 hover:bg-gray-700" : "text-gray-600 hover:bg-gray-100"}`}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className={`text-lg font-bold ${isDark ? "text-gray-100" : "text-gray-900"}`}>Mua vé</h1>
          </div>
          <Button variant="ghost" size="icon" onClick={toggleTheme} className={isDark ? "text-gray-300 hover:bg-gray-700" : "text-gray-600 hover:bg-gray-100"}>
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto">
          <SpaceBuyTickets isDark={isDark} />
        </div>
      </div>
    </div>
  );
};

export default SpaceBuyTicketsPage;

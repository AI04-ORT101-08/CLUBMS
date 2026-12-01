import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import SpaceDisabledGate from "./components/SpaceDisabledGate";
import { AuthProvider } from "./contexts/AuthContext";
import { BackgroundPaymentProvider } from "./contexts/BackgroundPaymentContext";
import { ThemeProvider } from "./components/ThemeProvider";
import { LanguageProvider } from "./contexts/LanguageContext";
import { SystemThemeProvider } from "./components/SystemThemeProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import MaintenanceWrapper from "./components/MaintenanceWrapper";
import GlassBackground from "./components/GlassBackground";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import OAuthConsent, { OAUTH_NEXT_KEY } from "./pages/OAuthConsent";
import { supabase as __sb } from "@/integrations/supabase/client";
import { useEffect as __useEffect } from "react";

function OAuthResume() {
  __useEffect(() => {
    const go = (has: boolean) => {
      const next = sessionStorage.getItem(OAUTH_NEXT_KEY);
      if (has && next && next.startsWith("/.lovable/oauth/consent") && window.location.pathname !== "/.lovable/oauth/consent") {
        sessionStorage.removeItem(OAUTH_NEXT_KEY);
        window.location.replace(next);
      }
    };
    __sb.auth.getSession().then(({ data }) => go(!!data.session));
    const { data: sub } = __sb.auth.onAuthStateChange((_e, s) => go(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);
  return null;
}
import Setup from "./pages/Setup";
import Admin from "./pages/Admin";
import Payment from "./pages/Payment";
import EventRegister from "./pages/EventRegister";
import EventCheckout from "./pages/EventCheckout";
import FptStudentRegisterPage from "./pages/FptStudentRegisterPage";
import FptPaymentPage from "./pages/FptPaymentPage";
import Kiosk from "./pages/Kiosk";
import NotFound from "./pages/NotFound";
import Members from "./pages/Members";

import SyncAccounts from "./pages/SyncAccounts";
import UserManagement from "./pages/UserManagement";
import ClubFunds from "./pages/ClubFunds";

import Tasks from "./pages/Tasks";
import SystemSettings from "./pages/SystemSettings";
import PasswordResetRequests from "./pages/PasswordResetRequests";
import MyDepartment from "./pages/MyDepartment";
import Events from "./pages/Events";
import Tickets from "./pages/Tickets";
import GoogleSheets from "./pages/GoogleSheets";
import Shopping from "./pages/Shopping";
import Register from "./pages/Register";
import RegistrationRequests from "./pages/RegistrationRequests";
import TicketView from "./pages/TicketView";
import CheckTicket from "./pages/CheckTicket";
import MiraiSpace from "./pages/MiraiSpace";
import SpaceAuth from "./pages/SpaceAuth";
import SpaceProfile from "./pages/SpaceProfile";
import SpaceBuyTicketsPage from "./pages/SpaceBuyTicketsPage";
import SpaceMyTicketsPage from "./pages/SpaceMyTicketsPage";
import BugReports from "./pages/BugReports";
import BugReportDetail from "./pages/BugReportDetail";
import Donate from "./pages/Donate";
import Discord from "./pages/Discord";
import DiscordAuth from "./pages/DiscordAuth";
import Unsubscribe from "./pages/Unsubscribe";
import SpaceQuiz from "./pages/SpaceQuiz";
import QuizAdmin from "./pages/QuizAdmin";
import SpaceStamps from "./pages/SpaceStamps";
import StampScanner from "./pages/StampScanner";
import StampAdmin from "./pages/StampAdmin";
import StampCampaignDetail from "./pages/StampCampaignDetail";
import ClubEmail from "./pages/ClubEmail";
import TenantManagement from "./pages/TenantManagement";
import TenantAdmin from "./pages/TenantAdmin";
import Footer from "./components/Footer";
import BugReportBubble from "./components/BugReportBubble";
import PageTransition from "./components/PageTransition";
import { AnimatePresence } from "framer-motion";

const queryClient = new QueryClient();

const P = ({ children }: { children: React.ReactNode }) => (
  <PageTransition>{children}</PageTransition>
);

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<P><Index /></P>} />
        <Route path="/register" element={<P><Register /></P>} />
        <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
        <Route path="/auth" element={<P><Auth /></P>} />
        <Route path="/setup" element={<P><Setup /></P>} />
        <Route path="/admin" element={<ProtectedRoute><P><Admin /></P></ProtectedRoute>} />
        <Route path="/payment" element={<P><Payment /></P>} />
        <Route path="/payment/:eventId/register" element={<P><EventRegister /></P>} />
        <Route path="/payment/:eventId/checkout" element={<P><EventCheckout /></P>} />
        <Route path="/payment/:eventId/fpt-register" element={<P><FptStudentRegisterPage /></P>} />
        <Route path="/payment/fpt/:token" element={<P><FptPaymentPage /></P>} />
        <Route path="/kiosk" element={<P><Kiosk /></P>} />
        <Route path="/kiosk/:eventId" element={<P><Kiosk /></P>} />
        <Route path="/members" element={<ProtectedRoute requireAdmin><P><Members /></P></ProtectedRoute>} />
        <Route path="/sync-accounts" element={<ProtectedRoute requireSuperAdmin><P><SyncAccounts /></P></ProtectedRoute>} />
        <Route path="/user-management" element={<ProtectedRoute requireAdmin><P><UserManagement /></P></ProtectedRoute>} />
        <Route path="/club-funds" element={<ProtectedRoute><P><ClubFunds /></P></ProtectedRoute>} />
        <Route path="/tasks" element={<ProtectedRoute><P><Tasks /></P></ProtectedRoute>} />
        <Route path="/system-settings" element={<ProtectedRoute requireAdmin><P><SystemSettings /></P></ProtectedRoute>} />
        <Route path="/password-reset-requests" element={<ProtectedRoute requireAdmin><P><PasswordResetRequests /></P></ProtectedRoute>} />
        <Route path="/my-department" element={<ProtectedRoute><P><MyDepartment /></P></ProtectedRoute>} />
        <Route path="/events" element={<ProtectedRoute requireAdmin><P><Events /></P></ProtectedRoute>} />
        <Route path="/tickets" element={<P><Tickets /></P>} />
        <Route path="/google-sheets" element={<ProtectedRoute requireAdmin><P><GoogleSheets /></P></ProtectedRoute>} />
        <Route path="/shopping" element={<ProtectedRoute><P><Shopping /></P></ProtectedRoute>} />
        <Route path="/registration-requests" element={<ProtectedRoute requireAdmin><P><RegistrationRequests /></P></ProtectedRoute>} />
        <Route path="/speaker" element={<Navigate to="/" replace />} />
        <Route path="/speaker/:id" element={<Navigate to="/" replace />} />
        <Route path="/ticket-view/:ticketId" element={<TicketView />} />
        <Route path="/check-ticket" element={<P><CheckTicket /></P>} />
        <Route path="/space" element={<SpaceDisabledGate><P><MiraiSpace /></P></SpaceDisabledGate>} />
        <Route path="/space/auth" element={<SpaceDisabledGate><P><SpaceAuth /></P></SpaceDisabledGate>} />
        <Route path="/space/profile/:userId" element={<SpaceDisabledGate><P><SpaceProfile /></P></SpaceDisabledGate>} />
        <Route path="/space/profile" element={<SpaceDisabledGate><P><SpaceProfile /></P></SpaceDisabledGate>} />
        <Route path="/space/buy-tickets" element={<SpaceDisabledGate><P><SpaceBuyTicketsPage /></P></SpaceDisabledGate>} />
        <Route path="/space/my-tickets" element={<SpaceDisabledGate><P><SpaceMyTicketsPage /></P></SpaceDisabledGate>} />
        <Route path="/space/quiz" element={<SpaceDisabledGate><P><SpaceQuiz /></P></SpaceDisabledGate>} />
        <Route path="/space/stamps" element={<SpaceDisabledGate><P><SpaceStamps /></P></SpaceDisabledGate>} />
        <Route path="/space/stamps/scan" element={<SpaceDisabledGate><P><StampScanner /></P></SpaceDisabledGate>} />
        <Route path="/admin/quiz" element={<SpaceDisabledGate><ProtectedRoute requireAdmin><P><QuizAdmin /></P></ProtectedRoute></SpaceDisabledGate>} />
        <Route path="/admin/stamps" element={<SpaceDisabledGate><ProtectedRoute requireAdmin><P><StampAdmin /></P></ProtectedRoute></SpaceDisabledGate>} />
        <Route path="/admin/stamps/:campaignId" element={<SpaceDisabledGate><ProtectedRoute requireAdmin><P><StampCampaignDetail /></P></ProtectedRoute></SpaceDisabledGate>} />
        <Route path="/admin/club-email" element={<ProtectedRoute requireAdmin><P><ClubEmail /></P></ProtectedRoute>} />
        <Route path="/admin/tenants" element={<ProtectedRoute requireSuperAdmin><P><TenantManagement /></P></ProtectedRoute>} />
        <Route path="/tenant" element={<ProtectedRoute requireTenantAdmin><P><TenantAdmin /></P></ProtectedRoute>} />
        <Route path="/bug-reports" element={<ProtectedRoute requireAdmin><P><BugReports /></P></ProtectedRoute>} />
        <Route path="/bug-reports/:id" element={<ProtectedRoute requireAdmin><P><BugReportDetail /></P></ProtectedRoute>} />
        <Route path="/speaker-admin" element={<Navigate to="/admin" replace />} />
        <Route path="/donate" element={<P><Donate /></P>} />
        <Route path="/discord" element={<P><Discord /></P>} />
        <Route path="/auth/discord" element={<P><DiscordAuth /></P>} />
        <Route path="/unsubscribe" element={<P><Unsubscribe /></P>} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<P><NotFound /></P>} />
      </Routes>
    </AnimatePresence>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" forcedTheme="light">
      <SystemThemeProvider>
        <TooltipProvider>
          <AuthProvider>
            <LanguageProvider>
              <BackgroundPaymentProvider>
                <MaintenanceWrapper>
                  <Toaster />
                  <Sonner />
                  <BrowserRouter><OAuthResume />
                    <GlassBackground>
                      <AnimatedRoutes />
                    </GlassBackground>
                    <BugReportBubble />
                    <Footer />
                  </BrowserRouter>
                </MaintenanceWrapper>
              </BackgroundPaymentProvider>
            </LanguageProvider>
          </AuthProvider>
        </TooltipProvider>
      </SystemThemeProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;

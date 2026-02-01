import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./components/ThemeProvider";
import { SystemThemeProvider } from "./components/SystemThemeProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import MaintenanceWrapper from "./components/MaintenanceWrapper";
import SakuraFalling from "./components/SakuraFalling";
import BackgroundMusic from "./components/BackgroundMusic";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Setup from "./pages/Setup";
import Admin from "./pages/Admin";
import Payment from "./pages/Payment";
import EventRegister from "./pages/EventRegister";
import EventCheckout from "./pages/EventCheckout";
import Kiosk from "./pages/Kiosk";
import NotFound from "./pages/NotFound";
import Members from "./pages/Members";
import RegistrationCodes from "./pages/RegistrationCodes";
import SyncAccounts from "./pages/SyncAccounts";
import UserManagement from "./pages/UserManagement";
import ClubFunds from "./pages/ClubFunds";
import Notifications from "./pages/Notifications";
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
import Speakers from "./pages/Speakers";
import SpeakerDisplay from "./pages/SpeakerDisplay";
import Footer from "./components/Footer";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <SystemThemeProvider>
        <TooltipProvider>
          <AuthProvider>
            <MaintenanceWrapper>
              <SakuraFalling />
              <BackgroundMusic />
              <Toaster />
              <Sonner />
              <Footer />
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/setup" element={<Setup />} />
                  <Route 
                    path="/admin" 
                    element={
                      <ProtectedRoute>
                        <Admin />
                      </ProtectedRoute>
                    } 
                  />
                  <Route path="/payment" element={<Payment />} />
                  <Route path="/payment/:eventId/register" element={<EventRegister />} />
                  <Route path="/payment/:eventId/checkout" element={<EventCheckout />} />
                  <Route 
                    path="/kiosk"
                    element={
                      <ProtectedRoute>
                        <Kiosk />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/members" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <Members />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/registration-codes" 
                    element={
                      <ProtectedRoute requireSuperAdmin>
                        <RegistrationCodes />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/sync-accounts" 
                    element={
                      <ProtectedRoute requireSuperAdmin>
                        <SyncAccounts />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/user-management" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <UserManagement />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/club-funds" 
                    element={
                      <ProtectedRoute>
                        <ClubFunds />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/notifications" 
                    element={
                      <ProtectedRoute>
                        <Notifications />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/tasks" 
                    element={
                      <ProtectedRoute>
                        <Tasks />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/system-settings" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <SystemSettings />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/password-reset-requests" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <PasswordResetRequests />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/my-department" 
                    element={
                      <ProtectedRoute>
                        <MyDepartment />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/events" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <Events />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/tickets" 
                    element={<Tickets />} 
                  />
                  <Route 
                    path="/google-sheets" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <GoogleSheets />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/shopping" 
                    element={
                      <ProtectedRoute>
                        <Shopping />
                      </ProtectedRoute>
                    } 
                  />
                  <Route 
                    path="/registration-requests" 
                    element={
                      <ProtectedRoute requireAdmin>
                        <RegistrationRequests />
                      </ProtectedRoute>
                    } 
                  />
                  <Route path="/speaker" element={<Speakers />} />
                  <Route path="/speaker/:id" element={<SpeakerDisplay />} />
                  {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
            </MaintenanceWrapper>
          </AuthProvider>
        </TooltipProvider>
      </SystemThemeProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;

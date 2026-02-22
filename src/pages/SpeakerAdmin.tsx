import Navigation from "@/components/Navigation";
import PageTransition from "@/components/PageTransition";
import SpeakerManagement from "@/components/SpeakerManagement";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const SpeakerAdmin = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen">
      <Navigation />
      <PageTransition>
        <main className="container mx-auto px-4 py-4 sm:py-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/admin')}
            className="mb-4 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Quay lại Dashboard
          </Button>
          <SpeakerManagement />
        </main>
      </PageTransition>
    </div>
  );
};

export default SpeakerAdmin;

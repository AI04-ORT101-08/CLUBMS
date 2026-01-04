import Navigation from "@/components/Navigation";
import GoogleSheetsManagement from "@/components/GoogleSheetsManagement";

const GoogleSheets = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-4 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-primary-light bg-clip-text text-transparent">
            Quản lý Google Sheets
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Kết nối và chỉnh sửa Google Sheets trực tiếp
          </p>
        </div>

        <GoogleSheetsManagement />
      </main>
    </div>
  );
};

export default GoogleSheets;

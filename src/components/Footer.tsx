0const Footer = () => {
  return (
    <footer className="fixed bottom-0 left-0 right-0 bg-background/80 backdrop-blur-sm border-t border-border z-40">
      <div className="container mx-auto px-4 py-2">
        <p className="text-xs text-center text-muted-foreground">
          MiraiPay version 2.0.1.0 | Tạo bởi <span className="font-medium">Vinhdd</span> | Bản quyền thuộc về{" "}
          <span className="font-medium">Miraijc</span>
        </p>
      </div>
    </footer>
  );
};

export default Footer;

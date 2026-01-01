import { useState, useRef, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Move, QrCode, Hash, Eye } from "lucide-react";
import QRCode from "qrcode";

export interface Position {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TemplateStyles {
  qrBgColor: string;
  qrColor: string;
  codeBgColor: string;
  codeColor: string;
}

interface TemplatePositionEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateFile: File | null;
  templateUrl: string | null;
  initialQrPosition: Position | null;
  initialCodePosition: Position | null;
  initialStyles?: TemplateStyles;
  onSave: (qrPosition: Position, codePosition: Position, styles: TemplateStyles) => void;
}

const DEFAULT_SIZE = { width: 100, height: 100 };
const DEFAULT_STYLES: TemplateStyles = {
  qrBgColor: "#FFFFFF",
  qrColor: "#000000",
  codeBgColor: "#FFFFFF",
  codeColor: "#000000",
};
const SAMPLE_TICKET_CODE = "ABC1234";

const TemplatePositionEditor = ({
  open,
  onOpenChange,
  templateFile,
  templateUrl,
  initialQrPosition,
  initialCodePosition,
  initialStyles,
  onSave,
}: TemplatePositionEditorProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0, scale: 1 });
  const [templateSrc, setTemplateSrc] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [showPreview, setShowPreview] = useState(false);
  
  const [qrPosition, setQrPosition] = useState<Position>(
    initialQrPosition || { x: 50, y: 50, ...DEFAULT_SIZE }
  );
  const [codePosition, setCodePosition] = useState<Position>(
    initialCodePosition || { x: 200, y: 50, width: 150, height: 40 }
  );
  const [styles, setStyles] = useState<TemplateStyles>(initialStyles || DEFAULT_STYLES);
  
  const [dragging, setDragging] = useState<"qr" | "code" | null>(null);
  const [resizing, setResizing] = useState<"qr" | "code" | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Generate sample QR code
  useEffect(() => {
    const generateQR = async () => {
      try {
        const url = await QRCode.toDataURL(JSON.stringify({ code: SAMPLE_TICKET_CODE, event: "Demo Event" }), {
          width: 200,
          margin: 1,
          color: {
            dark: styles.qrColor,
            light: styles.qrBgColor,
          },
        });
        setQrDataUrl(url);
      } catch (err) {
        console.error("Error generating QR:", err);
      }
    };
    generateQR();
  }, [styles.qrColor, styles.qrBgColor]);

  // Load template image
  useEffect(() => {
    if (templateFile) {
      const url = URL.createObjectURL(templateFile);
      setTemplateSrc(url);
      return () => URL.revokeObjectURL(url);
    } else if (templateUrl) {
      setTemplateSrc(templateUrl);
    }
  }, [templateFile, templateUrl]);

  // Reset positions when modal opens
  useEffect(() => {
    if (open) {
      setQrPosition(initialQrPosition || { x: 50, y: 50, ...DEFAULT_SIZE });
      setCodePosition(initialCodePosition || { x: 200, y: 50, width: 150, height: 40 });
      setStyles(initialStyles || DEFAULT_STYLES);
      setImageLoaded(false);
      setShowPreview(false);
    }
  }, [open, initialQrPosition, initialCodePosition, initialStyles]);

  const handleImageLoad = () => {
    if (imageRef.current && containerRef.current) {
      const img = imageRef.current;
      const container = containerRef.current;
      
      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;
      
      const scaleX = containerWidth / img.naturalWidth;
      const scaleY = containerHeight / img.naturalHeight;
      const scale = Math.min(scaleX, scaleY, 1);
      
      setImageDimensions({
        width: img.naturalWidth * scale,
        height: img.naturalHeight * scale,
        scale,
      });
      setImageLoaded(true);
    }
  };

  const handleMouseDown = (e: React.MouseEvent, type: "qr" | "code", isResize: boolean = false) => {
    if (showPreview) return; // Disable drag in preview mode
    e.preventDefault();
    e.stopPropagation();
    
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    
    if (isResize) {
      setResizing(type);
    } else {
      setDragging(type);
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current || (!dragging && !resizing)) return;
    
    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    
    const imageLeft = (rect.width - imageDimensions.width) / 2;
    const imageTop = (rect.height - imageDimensions.height) / 2;
    
    const x = (e.clientX - rect.left - imageLeft) / imageDimensions.scale;
    const y = (e.clientY - rect.top - imageTop) / imageDimensions.scale;
    
    if (dragging) {
      const setPosition = dragging === "qr" ? setQrPosition : setCodePosition;
      const position = dragging === "qr" ? qrPosition : codePosition;
      
      setPosition({
        ...position,
        x: Math.max(0, x - dragOffset.x / imageDimensions.scale),
        y: Math.max(0, y - dragOffset.y / imageDimensions.scale),
      });
    } else if (resizing) {
      const setPosition = resizing === "qr" ? setQrPosition : setCodePosition;
      const position = resizing === "qr" ? qrPosition : codePosition;
      
      const newWidth = Math.max(30, x - position.x);
      
      if (resizing === "qr") {
        // QR code: fixed square ratio
        setPosition({
          ...position,
          width: newWidth,
          height: newWidth, // Keep square
        });
      } else {
        // Ticket code: rectangle
        const newHeight = Math.max(20, y - position.y);
        setPosition({
          ...position,
          width: newWidth,
          height: newHeight,
        });
      }
    }
  }, [dragging, resizing, dragOffset, imageDimensions, qrPosition, codePosition]);

  const handleMouseUp = useCallback(() => {
    setDragging(null);
    setResizing(null);
  }, []);

  useEffect(() => {
    if (dragging || resizing) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [dragging, resizing, handleMouseMove, handleMouseUp]);

  const handleSave = () => {
    onSave(qrPosition, codePosition, styles);
    onOpenChange(false);
  };

  const getContainerOffset = () => {
    if (!containerRef.current) return { left: 0, top: 0 };
    return {
      left: (containerRef.current.clientWidth - imageDimensions.width) / 2,
      top: (containerRef.current.clientHeight - imageDimensions.height) / 2,
    };
  };

  const renderDraggable = (
    type: "qr" | "code",
    position: Position,
    label: string,
    icon: React.ReactNode,
    bgColor: string
  ) => {
    const scaledPosition = {
      x: position.x * imageDimensions.scale,
      y: position.y * imageDimensions.scale,
      width: position.width * imageDimensions.scale,
      height: position.height * imageDimensions.scale,
    };
    const offset = getContainerOffset();

    return (
      <div
        className={`absolute cursor-move border-2 border-dashed ${bgColor} flex items-center justify-center select-none`}
        style={{
          left: scaledPosition.x + offset.left,
          top: scaledPosition.y + offset.top,
          width: scaledPosition.width,
          height: scaledPosition.height,
        }}
        onMouseDown={(e) => handleMouseDown(e, type)}
      >
        <div className="flex flex-col items-center gap-1 pointer-events-none">
          {icon}
          <span className="text-xs font-medium text-center">{label}</span>
        </div>
        
        <div
          className="absolute bottom-0 right-0 w-4 h-4 bg-foreground cursor-se-resize"
          onMouseDown={(e) => handleMouseDown(e, type, true)}
        />
      </div>
    );
  };

  const renderPreviewElement = (type: "qr" | "code", position: Position) => {
    const scaledPosition = {
      x: position.x * imageDimensions.scale,
      y: position.y * imageDimensions.scale,
      width: position.width * imageDimensions.scale,
      height: position.height * imageDimensions.scale,
    };
    const offset = getContainerOffset();

    if (type === "qr") {
      return (
        <div
          className="absolute overflow-hidden flex items-center justify-center"
          style={{
            left: scaledPosition.x + offset.left,
            top: scaledPosition.y + offset.top,
            width: scaledPosition.width,
            height: scaledPosition.height,
            backgroundColor: styles.qrBgColor,
          }}
        >
          {qrDataUrl && (
            <img 
              src={qrDataUrl} 
              alt="QR Code" 
              className="w-full h-full object-contain"
            />
          )}
        </div>
      );
    }

    return (
      <div
        className="absolute overflow-hidden flex items-center justify-center font-mono font-bold"
        style={{
          left: scaledPosition.x + offset.left,
          top: scaledPosition.y + offset.top,
          width: scaledPosition.width,
          height: scaledPosition.height,
          backgroundColor: styles.codeBgColor,
          color: styles.codeColor,
          fontSize: Math.min(scaledPosition.height * 0.6, scaledPosition.width / SAMPLE_TICKET_CODE.length * 1.2),
        }}
      >
        {SAMPLE_TICKET_CODE}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Thiết lập vị trí QR Code và Mã vé</DialogTitle>
          <DialogDescription>
            Kéo thả để di chuyển, kéo góc để thay đổi kích thước
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Editor Canvas */}
          <div className="lg:col-span-2 space-y-2">
            <div 
              ref={containerRef}
              className="relative w-full h-[450px] bg-muted rounded-lg overflow-hidden"
            >
              {templateSrc && (
                <img
                  ref={imageRef}
                  src={templateSrc}
                  alt="Template"
                  onLoad={handleImageLoad}
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-w-full max-h-full object-contain"
                  style={{
                    width: imageDimensions.width || "auto",
                    height: imageDimensions.height || "auto",
                  }}
                  draggable={false}
                />
              )}
              
              {imageLoaded && !showPreview && (
                <>
                  {renderDraggable(
                    "qr",
                    qrPosition,
                    "QR Code",
                    <QrCode className="h-6 w-6" />,
                    "border-red-500 bg-red-500/20"
                  )}
                  {renderDraggable(
                    "code",
                    codePosition,
                    "Mã vé",
                    <Hash className="h-6 w-6" />,
                    "border-green-500 bg-green-500/20"
                  )}
                </>
              )}

              {imageLoaded && showPreview && (
                <>
                  {renderPreviewElement("qr", qrPosition)}
                  {renderPreviewElement("code", codePosition)}
                </>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Move className="h-4 w-4" />
                  <span>Kéo để di chuyển</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-foreground" />
                  <span>Kéo góc để resize</span>
                </div>
              </div>
              
              <Button
                type="button"
                variant={showPreview ? "default" : "outline"}
                size="sm"
                onClick={() => setShowPreview(!showPreview)}
              >
                <Eye className="mr-2 h-4 w-4" />
                {showPreview ? "Tắt preview" : "Xem preview"}
              </Button>
            </div>
          </div>

          {/* Color Settings */}
          <div className="space-y-4">
            <div className="p-4 border rounded-lg space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                <QrCode className="h-4 w-4 text-red-500" />
                Màu QR Code
              </h4>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Màu nền</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={styles.qrBgColor}
                      onChange={(e) => setStyles({ ...styles, qrBgColor: e.target.value })}
                      className="w-12 h-9 p-1"
                    />
                    <Input
                      type="text"
                      value={styles.qrBgColor}
                      onChange={(e) => setStyles({ ...styles, qrBgColor: e.target.value })}
                      className="flex-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Màu QR</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={styles.qrColor}
                      onChange={(e) => setStyles({ ...styles, qrColor: e.target.value })}
                      className="w-12 h-9 p-1"
                    />
                    <Input
                      type="text"
                      value={styles.qrColor}
                      onChange={(e) => setStyles({ ...styles, qrColor: e.target.value })}
                      className="flex-1 h-9 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 border rounded-lg space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                <Hash className="h-4 w-4 text-green-500" />
                Màu Mã vé
              </h4>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Màu nền</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={styles.codeBgColor}
                      onChange={(e) => setStyles({ ...styles, codeBgColor: e.target.value })}
                      className="w-12 h-9 p-1"
                    />
                    <Input
                      type="text"
                      value={styles.codeBgColor}
                      onChange={(e) => setStyles({ ...styles, codeBgColor: e.target.value })}
                      className="flex-1 h-9 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Màu chữ</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={styles.codeColor}
                      onChange={(e) => setStyles({ ...styles, codeColor: e.target.value })}
                      className="w-12 h-9 p-1"
                    />
                    <Input
                      type="text"
                      value={styles.codeColor}
                      onChange={(e) => setStyles({ ...styles, codeColor: e.target.value })}
                      className="flex-1 h-9 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Preview */}
            <div className="p-4 border rounded-lg space-y-2">
              <h4 className="font-medium text-sm">Xem nhanh</h4>
              <div className="flex items-center gap-3">
                <div 
                  className="w-14 h-14 flex items-center justify-center rounded"
                  style={{ backgroundColor: styles.qrBgColor }}
                >
                  {qrDataUrl && <img src={qrDataUrl} alt="QR" className="w-12 h-12" />}
                </div>
                <div 
                  className="px-2 py-1.5 rounded font-mono font-bold text-sm"
                  style={{ backgroundColor: styles.codeBgColor, color: styles.codeColor }}
                >
                  {SAMPLE_TICKET_CODE}
                </div>
              </div>
            </div>

            {/* Position info */}
            <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground space-y-1">
              <div>QR: {Math.round(qrPosition.x)}, {Math.round(qrPosition.y)} ({Math.round(qrPosition.width)}x{Math.round(qrPosition.height)})</div>
              <div>Mã: {Math.round(codePosition.x)}, {Math.round(codePosition.y)} ({Math.round(codePosition.width)}x{Math.round(codePosition.height)})</div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSave}>
            Lưu cấu hình
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TemplatePositionEditor;

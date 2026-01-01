import { useState, useRef, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Move, QrCode, Hash } from "lucide-react";

interface Position {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TemplatePositionEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateFile: File | null;
  templateUrl: string | null;
  initialQrPosition: Position | null;
  initialCodePosition: Position | null;
  onSave: (qrPosition: Position, codePosition: Position) => void;
}

const DEFAULT_SIZE = { width: 100, height: 100 };

const TemplatePositionEditor = ({
  open,
  onOpenChange,
  templateFile,
  templateUrl,
  initialQrPosition,
  initialCodePosition,
  onSave,
}: TemplatePositionEditorProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0, scale: 1 });
  const [templateSrc, setTemplateSrc] = useState<string | null>(null);
  
  const [qrPosition, setQrPosition] = useState<Position>(
    initialQrPosition || { x: 50, y: 50, ...DEFAULT_SIZE }
  );
  const [codePosition, setCodePosition] = useState<Position>(
    initialCodePosition || { x: 200, y: 50, width: 150, height: 40 }
  );
  
  const [dragging, setDragging] = useState<"qr" | "code" | null>(null);
  const [resizing, setResizing] = useState<"qr" | "code" | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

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
      setImageLoaded(false);
    }
  }, [open, initialQrPosition, initialCodePosition]);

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
    e.preventDefault();
    e.stopPropagation();
    
    const position = type === "qr" ? qrPosition : codePosition;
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
    
    // Calculate position relative to the scaled image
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
      const newHeight = Math.max(20, y - position.y);
      
      setPosition({
        ...position,
        width: newWidth,
        height: newHeight,
      });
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
    onSave(qrPosition, codePosition);
    onOpenChange(false);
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

    return (
      <div
        className={`absolute cursor-move border-2 border-dashed ${bgColor} flex items-center justify-center select-none`}
        style={{
          left: scaledPosition.x + (containerRef.current ? (containerRef.current.clientWidth - imageDimensions.width) / 2 : 0),
          top: scaledPosition.y + (containerRef.current ? (containerRef.current.clientHeight - imageDimensions.height) / 2 : 0),
          width: scaledPosition.width,
          height: scaledPosition.height,
        }}
        onMouseDown={(e) => handleMouseDown(e, type)}
      >
        <div className="flex flex-col items-center gap-1 pointer-events-none">
          {icon}
          <span className="text-xs font-medium text-center">{label}</span>
        </div>
        
        {/* Resize handle */}
        <div
          className="absolute bottom-0 right-0 w-4 h-4 bg-foreground cursor-se-resize"
          onMouseDown={(e) => handleMouseDown(e, type, true)}
        />
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Thiết lập vị trí QR Code và Mã vé</DialogTitle>
          <DialogDescription>
            Kéo thả để di chuyển, kéo góc để thay đổi kích thước
          </DialogDescription>
        </DialogHeader>

        <div 
          ref={containerRef}
          className="relative w-full h-[500px] bg-muted rounded-lg overflow-hidden"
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
          
          {imageLoaded && (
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
        </div>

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

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSave}>
            Lưu vị trí
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TemplatePositionEditor;

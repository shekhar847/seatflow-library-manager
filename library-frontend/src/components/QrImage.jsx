import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrImage({ value, size = 140, alt = "QR Code" }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let active = true;
    const generate = async () => {
      if (!value) {
        if (active) setSrc("");
        return;
      }
      try {
        const url = await QRCode.toDataURL(value, { width: size, margin: 1 });
        if (active) setSrc(url);
      } catch {
        // ignore QR error
      }
    };
    generate();
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{ borderRadius: "10px", border: "1px solid #e2e8f0", background: "#fff", padding: "6px" }}
    />
  );
}

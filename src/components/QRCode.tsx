import QR from 'qrcode';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** สร้าง path ของ QR (1 หน่วย = 1 โมดูล) คืนค่า null ถ้าข้อมูลยาวเกิน */
export function buildQR(text: string): { size: number; path: string } | null {
  try {
    const qr = QR.create(text, { errorCorrectionLevel: 'L' });
    const { size, data } = qr.modules;
    let path = '';
    for (let y = 0; y < size; y++) {
      let x = 0;
      while (x < size) {
        if (data[y * size + x]) {
          // รวมจุดดำที่ติดกันในแถวเดียวเป็นสี่เหลี่ยมเดียว ลดขนาด path
          let w = 1;
          while (x + w < size && data[y * size + x + w]) w++;
          path += `M${x + 4} ${y + 4}h${w}v1h-${w}z`;
          x += w;
        } else x++;
      }
    }
    return { size, path };
  } catch {
    return null;
  }
}

export function QRCode({ value, size = 240 }: { value: string; size?: number }) {
  const qr = useMemo(() => buildQR(value), [value]);
  if (!qr) return null;
  const vb = qr.size + 8; // ขอบขาว 4 โมดูลรอบด้านตามมาตรฐาน
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`}>
      <Rect x={0} y={0} width={vb} height={vb} fill="#FFFFFF" />
      <Path d={qr.path} fill="#000000" />
    </Svg>
  );
}

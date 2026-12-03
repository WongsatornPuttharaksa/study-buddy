import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * อ่านข้อความจากรูปด้วย OCR.space (รองรับภาษาไทยด้วย OCR Engine 2)
 * - ทำงานได้ทั้งบน Expo Go, iOS และ Android โดยไม่ต้องติดตั้ง native module เพิ่ม
 * - คีย์สาธิต "helloworld" ใช้ได้แต่จำกัดจำนวนครั้ง แนะนำให้สมัครคีย์ฟรีที่ https://ocr.space/ocrapi
 */
const ENDPOINT = 'https://api.ocr.space/parse/image';
export const DEMO_OCR_KEY = 'helloworld';

interface OcrSpaceResponse {
  ParsedResults?: { ParsedText?: string; ErrorMessage?: string }[];
  IsErroredOnProcessing?: boolean;
  ErrorMessage?: string | string[];
}

/** ย่อรูปให้ต่ำกว่า 1MB (ขีดจำกัดของแพ็กเกจฟรี) */
async function prepareImage(uri: string, width?: number): Promise<string> {
  let ctx = ImageManipulator.manipulate(uri);
  if (!width || width > 1800) ctx = ctx.resize({ width: 1800 });
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
  if (!result.base64) throw new Error('ไม่สามารถแปลงรูปได้');
  return result.base64;
}

export async function recognizeText(uri: string, apiKey?: string, width?: number): Promise<string> {
  const base64 = await prepareImage(uri, width);
  const body = new FormData();
  body.append('base64Image', `data:image/jpeg;base64,${base64}`);
  body.append('OCREngine', '2');
  body.append('scale', 'true');
  body.append('isTable', 'true');
  body.append('detectOrientation', 'true');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { apikey: apiKey?.trim() || DEMO_OCR_KEY },
      body,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`OCR server ตอบกลับ ${res.status}`);
    const json = (await res.json()) as OcrSpaceResponse;
    if (json.IsErroredOnProcessing) {
      const msg = Array.isArray(json.ErrorMessage) ? json.ErrorMessage.join(' ') : json.ErrorMessage;
      throw new Error(msg || 'อ่านรูปไม่สำเร็จ');
    }
    const text = (json.ParsedResults ?? []).map((r) => r.ParsedText ?? '').join('\n').trim();
    if (!text) throw new Error('ไม่พบข้อความในรูป ลองถ่ายให้ชัดขึ้นหรือครอปเฉพาะตาราง');
    return text;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw new Error('หมดเวลาเชื่อมต่อ OCR ลองใหม่อีกครั้ง');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

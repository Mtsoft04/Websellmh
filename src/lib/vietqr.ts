import QRCode from "qrcode";
import { banks } from "@/lib/banks";

function field(tag: string, value: string) {
  return tag + String(value.length).padStart(2, "0") + value;
}
export function vietPayload(provider: string, account: string) {
  const bank = banks.find((b) => b.name === provider);
  if (!bank || !/^[A-Za-z0-9]{5,19}$/.test(account))
    throw Error("Invalid bank account");
  const beneficiary = field("00", bank.bin) + field("01", account);
  const transfer =
    field("00", "A000000727") +
    field("01", beneficiary) +
    field("02", "QRIBFTTA");
  const body = "000201010211" + field("38", transfer) + "53037045802VN6304";
  // CRC-16/CCITT-FALSE over ASCII including tag 63 and its length.
  let crc = 0xffff;
  for (const ch of body) {
    crc ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++)
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return body + crc.toString(16).padStart(4, "0").toUpperCase();
}
export function vietPNG(provider: string, account: string) {
  return QRCode.toBuffer(vietPayload(provider, account), {
    width: 512,
    margin: 4,
  });
}

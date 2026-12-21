const BANK_BIN = import.meta.env.VITE_BANK_BIN || ''
const ACCOUNT_NUMBER = import.meta.env.VITE_BANK_ACCOUNT_NUMBER || ''
const ACCOUNT_NAME = import.meta.env.VITE_BANK_ACCOUNT_NAME || ''

export const bankAccount = {
  bankName: 'TPBank',
  accountNumber: ACCOUNT_NUMBER,
  accountName: ACCOUNT_NAME
}

function field(id: string, value: string): string {
  const length = new TextEncoder().encode(value).length
  if (length > 99) throw new Error(`Giá trị QR của trường ${id} quá dài.`)
  return `${id}${length.toString().padStart(2, '0')}${value}`
}

function crc16CcittFalse(value: string): string {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(value)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function createVietQrPayload(orderCode: string, amount: number): string {
  if (!BANK_BIN || !ACCOUNT_NUMBER || !ACCOUNT_NAME) {
    throw new Error('Thiếu cấu hình tài khoản nhận tiền trong frontend/.env.')
  }
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Số tiền thanh toán không hợp lệ.')
  }

  const consumerAccount = field('00', BANK_BIN) + field('01', ACCOUNT_NUMBER)
  const merchantAccount =
    field('00', 'A000000727') +
    field('01', consumerAccount) +
    field('02', 'QRIBFTTA')
  const additionalData = field('05', orderCode)
  const payload =
    field('00', '01') +
    field('01', '12') +
    field('38', merchantAccount) +
    field('53', '704') +
    field('54', String(amount)) +
    field('58', 'VN') +
    field('59', ACCOUNT_NAME) +
    field('62', additionalData) +
    '6304'

  return payload + crc16CcittFalse(payload)
}

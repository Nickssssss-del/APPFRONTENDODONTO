import type { CardFields } from './types';

/**
 * Validates a credit card number using the Luhn algorithm.
 * The raw digits must be passed (no spaces).
 */
export function luhn(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits[i], 10);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Formats a raw digit string as a card number: "4111111111111111" → "4111 1111 1111 1111" */
export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

/** Formats raw digits as MM/YY: "0129" → "01/29" */
export function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return digits.slice(0, 2) + '/' + digits.slice(2);
}

/**
 * Valida el vencimiento "MM/AA" (mes y los 2 últimos dígitos del año: 08/30 = agosto de 2030).
 * Devuelve el mensaje de error o undefined si es válida.
 */
export function validateExpiry(value: string, now: Date = new Date()): string | undefined {
  const [mm, yy] = value.split('/');
  if (!mm || !yy || mm.length !== 2 || yy.length !== 2) return 'Escribe mes y año: MM/AA';
  const month = parseInt(mm, 10);
  if (month < 1 || month > 12) return 'El mes va de 01 a 12';
  const cardYear = 2000 + parseInt(yy, 10);
  // Las tarjetas duran como mucho unos 20 años: un año más lejano es un error de tipeo.
  if (cardYear > now.getFullYear() + 20) return 'Año inválido';
  const cardMonth = month;
  if (
    cardYear < now.getFullYear() ||
    (cardYear === now.getFullYear() && cardMonth < now.getMonth() + 1)
  ) {
    return 'Tarjeta vencida';
  }
  return undefined;
}

/** Error de un dato de la tarjeta, o undefined si está bien. */
export function validarCampo(key: keyof CardFields, value: string): string | undefined {
  switch (key) {
    case 'number': {
      const raw = value.replace(/\s/g, '');
      if (!raw) return 'Ingresa el número de tarjeta';
      if (raw.length < 13) return 'Número incompleto';
      if (!luhn(raw)) return 'Número de tarjeta inválido';
      return undefined;
    }
    case 'expiry':
      if (!value) return 'Ingresa la fecha de vencimiento';
      return validateExpiry(value);
    case 'cvv':
      if (!value) return 'Ingresa el CVV';
      if (value.length < 3) return 'CVV debe tener 3 o 4 dígitos';
      return undefined;
    case 'holder':
      if (!value.trim()) return 'Ingresa el nombre del titular';
      if (value.trim().length < 3) return 'Nombre demasiado corto';
      return undefined;
  }
}

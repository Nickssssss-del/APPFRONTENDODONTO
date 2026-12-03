import { useState, useCallback, useEffect } from 'react';
import { Lock, CreditCard } from 'lucide-react';
import type { CardFields, CardErrors } from './types';
import { formatCardNumber, formatExpiry, validarCampo } from './cardUtils';

interface Props {
  /** simulado: no se cobra nada (demo). mercadopago: la tarjeta la procesa Mercado Pago, nunca nuestro backend. */
  modo: 'simulado' | 'mercadopago';
  /**
   * Avisa cada vez que cambia si los 4 datos son válidos: el botón «Pagar» solo se habilita con una tarjeta válida.
   * Los datos de la tarjeta viven solo en el estado local de este componente: nunca se guardan ni se envían
   * a nuestro backend. Con Mercado Pago se tokenizan en su SDK; en modo simulado no salen del teléfono.
   */
  onValidityChange?: (valida: boolean) => void;
  disabled?: boolean;
}

const FIELD_CLASS =
  'w-full px-4 py-3.5 rounded-2xl border-2 bg-slatey-50 text-slatey-900 placeholder:text-slatey-500 focus:bg-white focus:outline-none transition-all';

export function CardPanel({ modo, onValidityChange, disabled }: Props) {
  // Ephemeral state — never persisted
  const [fields, setFields] = useState<CardFields>({
    number: '',
    expiry: '',
    cvv: '',
    holder: '',
  });
  const [errors, setErrors] = useState<CardErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof CardFields, boolean>>>({});

  const setField = useCallback(
    <K extends keyof CardFields>(key: K, value: CardFields[K]) => {
      setFields((prev) => ({ ...prev, [key]: value }));
      // Si el campo ya se revisó, se vuelve a validar mientras escribe: el error se va apenas se corrige
      // (antes quedaba el mensaje viejo hasta salir del campo).
      setErrors((prev) => ({ ...prev, [key]: touched[key] ? validarCampo(key, value) : undefined }));
    },
    [touched]
  );

  // El botón «Pagar» depende de esto: con un dato inválido no se puede pagar aunque el error no se vea todavía.
  const valida = (Object.keys(fields) as Array<keyof CardFields>).every((k) => !validarCampo(k, fields[k]));
  useEffect(() => {
    onValidityChange?.(valida);
  }, [valida, onValidityChange]);

  const handleBlur = (key: keyof CardFields, valor: string = fields[key]) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors((prev) => ({ ...prev, [key]: validarCampo(key, valor) }));
  };

  const borderClass = (key: keyof CardFields) => {
    if (touched[key] && errors[key]) return 'border-error-400';
    if (touched[key] && !errors[key] && fields[key]) return 'border-success-400';
    return 'border-slatey-200 focus:border-primary-400';
  };

  return (
    <div className="bg-white rounded-2xl border border-slatey-100 p-4 space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <CreditCard className="w-4 h-4 text-primary-500" aria-hidden="true" />
        <span className="text-xs font-semibold text-slatey-600 uppercase tracking-wide">
          Tarjeta de crédito o débito
        </span>
        <span className="ml-auto text-[10px] text-slatey-500 uppercase font-semibold">
          {modo === 'mercadopago' ? 'Mercado Pago' : 'Prueba'}
        </span>
      </div>

      {/* Card number */}
      <div>
        <label htmlFor="tarjeta-numero" className="block text-sm font-semibold text-slatey-700 mb-1.5">
          Número de tarjeta
        </label>
        <input
          id="tarjeta-numero"
          type="text"
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="4111 1111 1111 1111"
          maxLength={19}
          value={fields.number}
          disabled={disabled}
          onChange={(e) => {
            setField('number', formatCardNumber(e.target.value));
          }}
          onBlur={() => handleBlur('number')}
          aria-invalid={touched.number && !!errors.number}
          aria-describedby={errors.number ? 'err-number' : undefined}
          className={`${FIELD_CLASS} ${borderClass('number')} font-mono tracking-widest`}
        />
        {touched.number && errors.number && (
          <p id="err-number" role="alert" className="mt-1 text-xs text-error-600 font-medium">
            {errors.number}
          </p>
        )}
      </div>

      {/* Holder */}
      <div>
        <label htmlFor="tarjeta-titular" className="block text-sm font-semibold text-slatey-700 mb-1.5">
          Nombre en la tarjeta
        </label>
        <input
          id="tarjeta-titular"
          type="text"
          autoComplete="cc-name"
          placeholder="Como aparece en la tarjeta"
          value={fields.holder}
          disabled={disabled}
          onChange={(e) => setField('holder', e.target.value.toUpperCase())}
          onBlur={() => handleBlur('holder')}
          aria-invalid={touched.holder && !!errors.holder}
          aria-describedby={errors.holder ? 'err-holder' : undefined}
          className={`${FIELD_CLASS} ${borderClass('holder')} uppercase`}
        />
        {touched.holder && errors.holder && (
          <p id="err-holder" role="alert" className="mt-1 text-xs text-error-600 font-medium">
            {errors.holder}
          </p>
        )}
      </div>

      {/* Expiry + CVV */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="tarjeta-vencimiento" className="block text-sm font-semibold text-slatey-700 mb-1.5">
            Vencimiento
          </label>
          <input
          id="tarjeta-vencimiento"
            type="text"
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM/AA"
            maxLength={5}
            value={fields.expiry}
            disabled={disabled}
            onChange={(e) => {
              const valor = formatExpiry(e.target.value);
              setField('expiry', valor);
              // Con MM/AA completo se revisa al instante (no hace falta salir del campo).
              if (valor.length === 5) handleBlur('expiry', valor);
            }}
            onBlur={() => handleBlur('expiry')}
            aria-invalid={touched.expiry && !!errors.expiry}
            aria-describedby={touched.expiry && errors.expiry ? 'err-expiry' : 'ayuda-expiry'}
            className={`${FIELD_CLASS} ${borderClass('expiry')}`}
          />
          {touched.expiry && errors.expiry ? (
            <p id="err-expiry" role="alert" className="mt-1 text-xs text-error-600 font-medium">
              {errors.expiry}
            </p>
          ) : (
            <p id="ayuda-expiry" className="mt-1 text-xs text-slatey-500">Mes y año, ej.: 08/30</p>
          )}
        </div>
        <div>
          <label htmlFor="tarjeta-cvv" className="block text-sm font-semibold text-slatey-700 mb-1.5">
            CVV
          </label>
          <input
          id="tarjeta-cvv"
            type="password"
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="···"
            maxLength={4}
            value={fields.cvv}
            disabled={disabled}
            onChange={(e) => setField('cvv', e.target.value.replace(/\D/g, '').slice(0, 4))}
            onBlur={() => handleBlur('cvv')}
            aria-invalid={touched.cvv && !!errors.cvv}
            aria-describedby={errors.cvv ? 'err-cvv' : undefined}
            className={`${FIELD_CLASS} ${borderClass('cvv')}`}
          />
          {touched.cvv && errors.cvv && (
            <p id="err-cvv" role="alert" className="mt-1 text-xs text-error-600 font-medium">
              {errors.cvv}
            </p>
          )}
        </div>
      </div>

      {/* Security notice */}
      <div className="flex items-center gap-2 pt-1">
        <Lock className="w-3.5 h-3.5 text-success-600 flex-shrink-0" aria-hidden="true" />
        <p className="text-[11px] text-slatey-500 leading-snug">
          {modo === 'mercadopago' ? 'Tu tarjeta la procesa Mercado Pago.' : 'Pago de prueba: no se realiza ningún cobro.'}
          {' '}Nunca guardamos tu número ni CVV.
        </p>
      </div>
    </div>
  );
}


import { z } from 'zod';

export const BOOKING_STATUS_OPTIONS = [
  { value: 'WAITING_CONFIRMATION', label: 'Oczekuje na potwierdzenie' },
  { value: 'CONFIRM', label: 'Potwierdzona' },
  { value: 'CANCEL', label: 'Anulowana' },
];

export const BOOKING_TYPE_OPTIONS = [
  { value: 'REGULAR_TABLE', label: 'Stolik / Sala VIP' },
  { value: 'PARTY_EVENT', label: 'Bankiet i przyjęcie' },
  { value: 'DELIVERY', label: 'Dostawa do domu' },
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'AT_TABLE', label: 'Płatność przy stoliku' },
  { value: 'CARD', label: 'Płatność kartą' },
  { value: 'PAYU', label: 'Płatność online (PayU)' },
];

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'UNPAID', label: 'Nieopłacone' },
  { value: 'PENDING', label: 'Oczekuje na płatność' },
  { value: 'PAID', label: 'Opłacone' },
  { value: 'FAILED', label: 'Nieudane' },
  { value: 'CANCELLED', label: 'Anulowane' },
];

export const bookingItemSchema = z.object({
  menu_item_id: z.coerce
    .number({ required_error: 'Wymagane jest ID dania z menu' })
    .int()
    .positive('Nieprawidłowe ID dania z menu'),
  quantity: z.coerce
    .number()
    .int()
    .min(1, 'Ilość musi wynosić co najmniej 1')
    .max(100, 'Ilość nie może przekraczać 100')
    .default(1),
  note: z
    .string()
    .trim()
    .max(300, 'Uwagi do dania nie mogą przekraczać 300 znaków')
    .optional()
    .nullable(),
});

const baseBookingFields = {
  booking_type: z
    .enum(['REGULAR_TABLE', 'PARTY_EVENT', 'DELIVERY'])
    .default('REGULAR_TABLE'),

  space_type_id: z
    .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
    .optional()
    .nullable(),

  rooms_requested: z.coerce
    .number()
    .int('Musi być liczbą całkowitą')
    .min(1, 'Wymagany jest co najmniej 1 stolik/sala')
    .max(20, 'Liczba stolików/sal nie może przekraczać 20')
    .default(1),

  customer_name: z
    .string({ required_error: 'Imię i nazwisko gościa jest wymagane' })
    .trim()
    .min(2, 'Imię i nazwisko musi mieć co najmniej 2 znaki')
    .max(100, 'Imię i nazwisko nie może przekraczać 100 znaków'),

  customer_phone: z
    .string({ required_error: 'Numer telefonu gościa jest wymagany' })
    .trim()
    .regex(/^[0-9+\s\-().]{8,20}$/, 'Numer telefonu musi zawierać od 8 do 20 znaków'),

  customer_email: z
    .string()
    .trim()
    .optional()
    .nullable()
    .or(z.literal(''))
    .refine(
      (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Proszę podać prawidłowy adres e-mail'
    ),

  booking_date: z
    .string({ required_error: 'Data rezerwacji jest wymagana' })
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Proszę wybrać prawidłową datę (RRRR-MM-DD)'),

  booking_time: z
    .string({ required_error: 'Godzina rezerwacji jest wymagana' })
    .trim()
    .regex(
      /^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/,
      'Proszę podać prawidłową godzinę (GG:mm)'
    ),

  duration_minutes: z.coerce
    .number()
    .int()
    .min(30, 'Minimalny czas trwania to 30 minut')
    .max(480, 'Maksymalny czas trwania to 480 minut')
    .default(120),

  guest_adults: z.coerce
    .number({ required_error: 'Liczba dorosłych jest wymagana' })
    .int()
    .min(1, 'Wymagana jest co najmniej 1 osoba dorosła')
    .max(500, 'Liczba dorosłych nie może przekraczać 500')
    .default(2),

  guest_children: z.coerce
    .number()
    .int()
    .min(0, 'Liczba dzieci nie może być ujemna')
    .max(200, 'Liczba dzieci nie może przekraczać 200')
    .default(0),

  event_type: z
    .string()
    .trim()
    .max(150, 'Rodzaj wydarzenia nie może przekraczać 150 znaków')
    .optional()
    .nullable()
    .or(z.literal('')),

  special_requests: z
    .string()
    .trim()
    .max(1000, 'Życzenia specjalne nie mogą przekraczać 1000 znaków')
    .optional()
    .nullable()
    .or(z.literal('')),

  status: z
    .enum(['WAITING_CONFIRMATION', 'CONFIRM', 'CANCEL'])
    .default('WAITING_CONFIRMATION'),

  payment_method: z
    .enum(['AT_TABLE', 'CARD', 'PAYU'])
    .optional()
    .default('AT_TABLE'),

  payment_status: z
    .enum(['UNPAID', 'PENDING', 'PAID', 'FAILED', 'CANCELLED'])
    .optional()
    .default('UNPAID'),

  admin_note: z
    .string()
    .trim()
    .max(1000, 'Notatka administratora nie może przekraczać 1000 znaków')
    .optional()
    .nullable()
    .or(z.literal('')),

  items: z.array(bookingItemSchema).optional().default([]),
};

export const bookingFormSchema = z
  .object(baseBookingFields)
  .superRefine((data, ctx) => {
    if (
      data.booking_type !== 'DELIVERY' &&
      (!data.space_type_id || Number(data.space_type_id) <= 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['space_type_id'],
        message: 'Proszę wybrać przestrzeń restauracyjną',
      });
    }
  });

export const publicOrderBookingSchema = z
  .object({
    ...baseBookingFields,
    customer_email: z
      .string({ required_error: 'Adres e-mail klienta jest wymagany' })
      .trim()
      .min(1, 'Adres e-mail klienta jest wymagany')
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Proszę podać prawidłowy adres e-mail klienta'),
    items: z
      .array(bookingItemSchema)
      .min(1, 'Proszę wybrać co najmniej jedno danie, aby złożyć zamówienie'),
  })
  .superRefine((data, ctx) => {
    if (
      data.booking_type !== 'DELIVERY' &&
      (!data.space_type_id || Number(data.space_type_id) <= 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['space_type_id'],
        message: 'Proszę wybrać rodzaj sali lub przestrzeni',
      });
    }
  });

export const lookupFormSchema = z
  .object({
    searchType: z.enum(['phone', 'email', 'code']).default('phone'),
    searchValue: z.string().trim().min(1, 'Proszę podać numer telefonu, adres e-mail lub kod'),
  })
  .superRefine((data, ctx) => {
    if (data.searchType === 'phone') {
      if (!/^[0-9+\s\-().]{8,20}$/.test(data.searchValue)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['searchValue'],
          message: 'Numer telefonu musi zawierać od 8 do 20 znaków',
        });
      }
    } else if (data.searchType === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.searchValue)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['searchValue'],
          message: 'Proszę podać prawidłowy adres e-mail (np. gosc@example.com)',
        });
      }
    } else if (data.searchType === 'code') {
      if (data.searchValue.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['searchValue'],
          message: 'Kod rezerwacji musi mieć co najmniej 4 znaki (np. BK-...)',
        });
      }
    }
  });

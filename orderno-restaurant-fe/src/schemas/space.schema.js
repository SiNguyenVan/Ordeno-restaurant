import { z } from 'zod';

export const spaceTypeFormSchema = z
  .object({
    code: z
      .string({ required_error: 'Kod przestrzeni jest wymagany' })
      .trim()
      .toUpperCase()
      .min(2, 'Kod musi mieć co najmniej 2 znaki')
      .max(30, 'Kod nie może przekraczać 30 znaków')
      .regex(
        /^[A-Z0-9_-]+$/,
        'Kod może zawierać wyłącznie wielkie litery, cyfry, myślniki lub podkreślenia'
      ),

    name: z
      .string({ required_error: 'Nazwa przestrzeni jest wymagana' })
      .trim()
      .min(2, 'Nazwa musi mieć co najmniej 2 znaki')
      .max(100, 'Nazwa nie może przekraczać 100 znaków'),

    description: z.string().trim().optional().or(z.literal('')),

    image_url: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine(
        (val) => !val || /^https?:\/\/.+/.test(val),
        'Adres URL zdjęcia musi zaczynać się od http:// lub https://'
      ),

    total_quantity: z.coerce
      .number({ required_error: 'Łączna liczba sal/stolików jest wymagana' })
      .int('Musi być liczbą całkowitą')
      .min(1, 'Liczba musi wynosić co najmniej 1')
      .default(1),

    min_capacity: z.coerce
      .number()
      .int('Minimalna pojemność musi być liczbą całkowitą')
      .min(1, 'Minimalna pojemność musi wynosić co najmniej 1')
      .default(1),

    max_capacity: z.coerce
      .number({ required_error: 'Maksymalna pojemność jest wymagana' })
      .int('Maksymalna pojemność musi być liczbą całkowitą')
      .min(1, 'Maksymalna pojemność musi wynosić co najmniej 1')
      .default(6),

    surcharge_fee: z.coerce
      .number()
      .min(0, 'Opłata dodatkowa nie może być ujemna')
      .default(0),

    sort_order: z.coerce.number().int().optional().default(0),

    is_active: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.min_capacity && data.max_capacity && data.max_capacity < data.min_capacity) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['max_capacity'],
        message: 'Maksymalna pojemność nie może być mniejsza niż minimalna',
      });
    }
  });

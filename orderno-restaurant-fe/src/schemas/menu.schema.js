import { z } from 'zod';

export const menuItemFormSchema = z
  .object({
    name: z
      .string({ required_error: 'Proszę podać nazwę dania' })
      .trim()
      .min(2, 'Nazwa dania musi mieć co najmniej 2 znaki')
      .max(150, 'Nazwa dania nie może przekraczać 150 znaków'),

    category_id: z.coerce
      .number({ required_error: 'Proszę wybrać kategorię' })
      .int('Nieprawidłowa kategoria')
      .positive('Proszę wybrać kategorię menu'),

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

    original_price: z.coerce
      .number({ required_error: 'Proszę podać cenę bazową' })
      .min(0, 'Cena bazowa musi być większa lub równa 0'),

    discount_price: z
      .union([z.string(), z.number()])
      .optional()
      .nullable()
      .refine(
        (val) =>
          val === '' ||
          val === null ||
          val === undefined ||
          (!isNaN(Number(val)) && Number(val) >= 0),
        'Cena promocyjna musi być większa lub równa 0'
      ),

    is_best_seller: z.boolean().optional().default(false),
    is_on_promo: z.boolean().optional().default(false),
    is_new: z.boolean().optional().default(false),
    is_available: z.boolean().optional().default(true),
    sort_order: z.coerce.number().optional().default(0),

    attributes: z
      .union([z.record(z.any()), z.string()])
      .optional()
      .nullable()
      .refine(
        (val) => {
          if (!val || (typeof val === 'string' && val.trim() === '')) return true;
          if (typeof val === 'object') return true;
          try {
            const parsed = JSON.parse(val);
            return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed);
          } catch {
            return false;
          }
        },
        'Atrybuty muszą być poprawnym obiektem JSON (np. {"ostrosc": "Łagodne"})'
      ),
  })
  .superRefine((data, ctx) => {
    const orig = Number(data.original_price);
    const disc =
      data.discount_price !== '' &&
      data.discount_price !== null &&
      data.discount_price !== undefined
        ? Number(data.discount_price)
        : null;

    if (disc !== null && !isNaN(disc) && disc > orig) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discount_price'],
        message: 'Cena promocyjna nie może być wyższa niż cena bazowa',
      });
    }
  });

export const categoryFormSchema = z.object({
  name: z
    .string({ required_error: 'Proszę podać nazwę kategorii' })
    .trim()
    .min(2, 'Nazwa kategorii musi mieć co najmniej 2 znaki')
    .max(100, 'Nazwa kategorii nie może przekraczać 100 znaków'),

  description: z.string().trim().optional().or(z.literal('')),

  sort_order: z.coerce.number().optional().default(0),

  is_active: z.boolean().optional().default(true),
});

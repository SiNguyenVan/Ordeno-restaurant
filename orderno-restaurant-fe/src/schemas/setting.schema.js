import { z } from 'zod';

export const SETTING_TYPES = Object.freeze({
  RESTAURANT_INFO: 'RESTAURANT_INFO',
});

export const ALLOWED_SETTING_TYPES = [SETTING_TYPES.RESTAURANT_INFO];

export const settingTypeSchema = z.enum([SETTING_TYPES.RESTAURANT_INFO], {
  errorMap: () => ({
    message: 'Typ ustawienia musi być równy RESTAURANT_INFO',
  }),
});

export const settingFormSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2, 'Klucz ustawienia musi mieć co najmniej 2 znaki')
    .max(100, 'Klucz ustawienia nie może przekraczać 100 znaków')
    .regex(/^[a-z0-9_]+$/, 'Klucz ustawienia musi być w formacie snake_case (małe litery, cyfry, podkreślenia)'),
  type: z.enum([SETTING_TYPES.RESTAURANT_INFO], {
    errorMap: () => ({
      message: 'Typ ustawienia musi być równy RESTAURANT_INFO',
    }),
  }),
  value: z.string().trim().min(1, 'Wartość ustawienia jest wymagana'),
  description: z.string().trim().max(500, 'Opis nie może przekraczać 500 znaków').optional(),
});

export const locationJsonSchema = z.object({
  lat: z.coerce.number().min(-90, 'Szerokość geograficzna musi mieścić się w przedziale od -90 do 90').max(90),
  lng: z.coerce.number().min(-180, 'Długość geograficzna musi mieścić się w przedziale od -180 do 180').max(180),
});

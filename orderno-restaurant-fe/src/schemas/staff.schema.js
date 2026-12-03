import { z } from 'zod';

export const PHONE_REGEX = /^[0-9+\s\-().]{8,20}$/;
export const VN_PHONE_REGEX = PHONE_REGEX;
export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;

export const STAFF_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'CHEF',
  'WAITER',
  'CASHIER',
];

export const STAFF_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

export const staffFormSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Imię i nazwisko musi mieć co najmniej 2 znaki')
      .max(100, 'Imię i nazwisko nie może przekraczać 100 znaków'),
    username: z.string().trim().optional(),
    email: z
      .string()
      .trim()
      .min(1, 'Proszę podać adres e-mail')
      .email('Nieprawidłowy format adresu e-mail'),
    phone: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine(
        (val) => !val || PHONE_REGEX.test(val),
        'Numer telefonu musi zawierać od 8 do 20 znaków (cyfry, +, spacje, myślniki)'
      ),
    password: z.string().optional(),
    role: z.enum(STAFF_ROLES, {
      errorMap: () => ({ message: 'Proszę wybrać rolę' }),
    }),
    salary: z
      .union([z.string(), z.number()])
      .optional()
      .refine(
        (val) =>
          val === '' ||
          val === undefined ||
          (!isNaN(Number(val)) && Number(val) >= 0),
        'Wynagrodzenie (PLN) musi być liczbą nieujemną'
      ),
    status: z.enum(STAFF_STATUSES, {
      errorMap: () => ({ message: 'Proszę wybrać status' }),
    }),
    avatar_url: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => !val || /^https?:\/\/.+/.test(val),
        'Adres URL awatara musi zaczynać się od http:// lub https://'
      ),
    isEditing: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.isEditing) {
      if (!data.username || data.username.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['username'],
          message: 'Nazwa użytkownika musi mieć co najmniej 3 znaki',
        });
      } else if (data.username.length > 30) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['username'],
          message: 'Nazwa użytkownika nie może przekraczać 30 znaków',
        });
      } else if (!USERNAME_REGEX.test(data.username)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['username'],
          message: 'Nazwa użytkownika może zawierać wyłącznie litery, cyfry i podkreślenia',
        });
      }

      if (!data.password || data.password.length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['password'],
          message: 'Hasło jest wymagane i musi mieć co najmniej 6 znaków',
        });
      }
    } else {
      if (data.password && data.password.length > 0 && data.password.length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['password'],
          message: 'Nowe hasło musi mieć co najmniej 6 znaków',
        });
      }
    }
  });

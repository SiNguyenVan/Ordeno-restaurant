const { z } = require('zod');

const PHONE_REGEX = /^[0-9+\s\-().]{8,20}$/;
const VN_PHONE_REGEX = PHONE_REGEX;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;

const STAFF_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'CHEF',
  'WAITER',
  'CASHIER',
];

const STAFF_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

const createStaffSchema = z.object({
  full_name: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters'),

  username: z
    .string({ required_error: 'Username is required' })
    .trim()
    .min(3, 'Username must be 3 to 30 characters (letters, numbers, underscores)')
    .max(30, 'Username must be 3 to 30 characters (letters, numbers, underscores)')
    .regex(
      USERNAME_REGEX,
      'Username must be 3 to 30 characters (letters, numbers, underscores)'
    ),

  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .email('Invalid email address format'),

  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || PHONE_REGEX.test(val),
      'Phone number must be between 8 and 20 characters (digits, +, spaces, hyphens)'
    ),

  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password is required and must be at least 6 characters'),

  role: z.enum(STAFF_ROLES, {
    errorMap: () => ({
      message: `Invalid role. Allowed roles: ${STAFF_ROLES.join(', ')}`,
    }),
  }),

  salary: z
    .union([z.number(), z.string()])
    .optional()
    .refine(
      (val) =>
        val === undefined ||
        val === '' ||
        val === null ||
        (!isNaN(Number(val)) && Number(val) >= 0),
      'Salary (PLN) must be a non-negative number'
    ),

  status: z
    .enum(STAFF_STATUSES, {
      errorMap: () => ({
        message: `Invalid account status. Allowed statuses: ${STAFF_STATUSES.join(', ')}`,
      }),
    })
    .optional()
    .default('ACTIVE'),

  avatar_url: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || /^https?:\/\/.+/.test(val),
      'Avatar URL must start with http:// or https://'
    ),
});

const updateStaffSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name cannot exceed 100 characters')
    .optional(),

  username: z
    .string()
    .trim()
    .min(3, 'Username must be 3 to 30 characters (letters, numbers, underscores)')
    .max(30, 'Username must be 3 to 30 characters (letters, numbers, underscores)')
    .regex(
      USERNAME_REGEX,
      'Username must be 3 to 30 characters (letters, numbers, underscores)'
    )
    .optional(),

  email: z
    .string()
    .trim()
    .email('Invalid email address format')
    .optional(),

  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || PHONE_REGEX.test(val),
      'Phone number must be between 8 and 20 characters (digits, +, spaces, hyphens)'
    ),

  password: z
    .string()
    .optional()
    .nullable()
    .refine(
      (val) => !val || val.length >= 6,
      'New password must be at least 6 characters'
    ),

  role: z
    .enum(STAFF_ROLES, {
      errorMap: () => ({
        message: `Invalid role. Allowed roles: ${STAFF_ROLES.join(', ')}`,
      }),
    })
    .optional(),

  salary: z
    .union([z.number(), z.string()])
    .optional()
    .refine(
      (val) =>
        val === undefined ||
        val === '' ||
        val === null ||
        (!isNaN(Number(val)) && Number(val) >= 0),
      'Salary (PLN) must be a non-negative number'
    ),

  status: z
    .enum(STAFF_STATUSES, {
      errorMap: () => ({
        message: `Invalid account status. Allowed statuses: ${STAFF_STATUSES.join(', ')}`,
      }),
    })
    .optional(),

  avatar_url: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || /^https?:\/\/.+/.test(val),
      'Avatar URL must start with http:// or https://'
    ),
});

const updateStaffStatusSchema = z.object({
  status: z.enum(STAFF_STATUSES, {
    errorMap: () => ({
      message: `Invalid account status. Allowed statuses: ${STAFF_STATUSES.join(', ')}`,
    }),
  }),
});

module.exports = {
  PHONE_REGEX,
  VN_PHONE_REGEX,
  USERNAME_REGEX,
  STAFF_ROLES,
  STAFF_STATUSES,
  createStaffSchema,
  updateStaffSchema,
  updateStaffStatusSchema,
};

export const ADMIN_EMAIL = 'amanda_silvasoares@hotmail.com';

export function isAdminEmail(email: string | null | undefined) {
  return (email ?? '').toLowerCase() === ADMIN_EMAIL;
}
